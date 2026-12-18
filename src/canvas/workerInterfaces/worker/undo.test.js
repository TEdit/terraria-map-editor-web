import { TileData } from "terraria-world-file";

import workerState from "../../workerState.js";
import LAYERS from "../../../utils/dbs/LAYERS.js";
import { renderRect } from "../../../utils/rendering/worldRenderer.js";
import editTiles from "./editTiles.js";
import blockReplace from "./blockReplace.js";
import blockSwap from "./blockSwap.js";
import { copySelection, cutSelection, pasteClipboard, clearSelection } from "./clipboard.js";
import { finalizeUndo, performUndo, performRedo, resetHistory } from "./undo.js";

const WIDTH = 600, HEIGHT = 500;
let tiles, messages, image;

const COLUMNS = ["blockId", "frameX", "frameY", "blockColor", "wallId", "wallColor", "liquidAmount", "liquidType", "flags"];
// As one buffer, comparing typed arrays of this size element by element is slow
const snapshot = () => Buffer.concat(COLUMNS.map(name => Buffer.from(tiles[name].slice().buffer)));
const same = (a, b) => Buffer.compare(a, b) === 0;
const history = () => messages.filter(({ action }) => action === "HISTORY").at(-1);
const block = (x, y) => tiles.getTile(x, y).blockId;

const edit = (tileEditArgs, options, layer = LAYERS.TILES) =>
    editTiles({ editType: "tileslist", tileEditArgs, layer, ...options }, 1);
const place = (tileEditArgs, blockId) => edit(tileEditArgs, { editBlockId: true, blockId });

// What the main thread's canvas shows after every PIXELS message
function expectImageMatchesTiles() {
    const full = renderRect(workerState.worldObject, workerState.layersVisibility, { x: 0, y: 0, width: WIDTH, height: HEIGHT });
    expect(Buffer.compare(Buffer.from(image.buffer), Buffer.from(full))).toBe(0);
}

beforeEach(() => {
    tiles = new TileData(WIDTH, HEIGHT);
    for (let i = 0; i < tiles.count; i++) {
        tiles.setTile(Math.floor(i / HEIGHT), i % HEIGHT, i % 3 ? { blockId: 1, blockColor: 5 } : { wallId: 4, wireRed: true });
    }
    workerState.worldObject = {
        header: { maxTilesX: WIDTH, maxTilesY: HEIGHT, worldSurface: 100, rockLayer: 200 },
        tiles,
        chests: { chests: [{ position: { x: 5, y: 5 }, name: "a" }] },
        signs: { signs: [] }
    };
    workerState.layersVisibility = Object.fromEntries(Object.values(LAYERS).map(layer => [layer, true]));
    workerState.clipboard = null;

    image = new Uint32Array(renderRect(workerState.worldObject, workerState.layersVisibility, { x: 0, y: 0, width: WIDTH, height: HEIGHT }));
    messages = [];
    vi.stubGlobal("postMessage", (message) => {
        messages.push(message);
        if (message.action === "PIXELS") {
            const pixels = new Uint32Array(message.pixels);
            for (let dy = 0; dy < message.height; dy++)
                image.set(pixels.subarray(dy * message.width, (dy + 1) * message.width), (message.y + dy) * WIDTH + message.x);
        }
    });
    resetHistory();
});

afterEach(() => vi.unstubAllGlobals());

describe("every kind of edit is one step that undoes and redoes", () => {
    const selection = { x1: 2, y1: 2, x2: 300, y2: 270 };
    const edits = {
        "draw": () => { place([[1, 1], [599, 499]], 2); place([[1, 1], [2, 1]], 3); finalizeUndo(1); },
        "paint": () => { edit([[0, 1]], { editBlockColor: true, blockColor: 12 }, LAYERS.TILEPAINT); finalizeUndo(1); },
        "fill": () => { editTiles({ editType: "floodfill", tileEditArgs: [0, 1], layer: LAYERS.TILES, editBlockId: true, blockId: 2 }, 1); finalizeUndo(1); },
        "replace blocks": () => blockReplace({ from: { layer: LAYERS.TILES, id: 1 }, to: { layer: LAYERS.TILES, id: 5 } }, 1),
        "replace wires with a liquid": () => blockReplace({ from: { layer: LAYERS.WIRES, id: "red" }, to: { layer: LAYERS.LIQUIDS, id: 1 } }, 1),
        "shuffle": () => blockSwap({}, 1),
        "clear": () => clearSelection(selection, 1),
        "cut": () => cutSelection(selection, 1),
        "paste": () => { copySelection(selection, 1); pasteClipboard({ anchorX: 450, anchorY: 301 }, 1); }
    };

    test.each(Object.entries(edits))("%s", (_, run) => {
        const before = snapshot(), chestsBefore = workerState.worldObject.chests.chests;
        run();
        const after = snapshot(), chestsAfter = workerState.worldObject.chests.chests;
        expect(same(after, before)).toBe(false);
        expectImageMatchesTiles();

        performUndo(1);
        expect(same(snapshot(), before)).toBe(true);
        expect(workerState.worldObject.chests.chests).toEqual(chestsBefore);
        expect(history()).toMatchObject({ canUndo: false, canRedo: true });
        expectImageMatchesTiles();

        performRedo(1);
        expect(same(snapshot(), after)).toBe(true);
        expect(workerState.worldObject.chests.chests).toEqual(chestsAfter);
        expect(history()).toMatchObject({ canUndo: true, canRedo: false });
        expectImageMatchesTiles();

        performUndo(1);
        expect(same(snapshot(), before)).toBe(true);
    });
});

test("undo after a replace reverts the replace, not the edit before it", () => {
    place([[0, 1]], 2);
    finalizeUndo(1);
    blockReplace({ from: { layer: LAYERS.TILES, id: 1 }, to: { layer: LAYERS.TILES, id: 5 } }, 1);

    performUndo(1);
    expect(block(0, 1)).toBe(2);
    expect(block(0, 2)).toBe(1);
});

test("an edit that changes nothing adds no step and keeps the redo", () => {
    place([[0, 1]], 2);
    finalizeUndo(1);
    performUndo(1);

    place([[0, 2]], 1);
    finalizeUndo(1);
    clearSelection({ x1: 0, y1: 0, x2: -1, y2: -1 }, 1);
    expect(history()).toMatchObject({ canUndo: false, canRedo: true });
});

test("pasting a chest onto itself is not an edit, pasting a changed one is", () => {
    const selection = { x1: 4, y1: 4, x2: 8, y2: 8 };
    copySelection(selection, 1);
    place([[0, 1]], 2);
    finalizeUndo(1);
    performUndo(1);
    pasteClipboard({ anchorX: 4, anchorY: 4 }, 1);
    expect(history()).toMatchObject({ canUndo: false, canRedo: true });

    workerState.worldObject.chests.chests = [{ position: { x: 5, y: 5 }, name: "b" }];
    pasteClipboard({ anchorX: 4, anchorY: 4 }, 1);
    expect(workerState.worldObject.chests.chests).toEqual([{ position: { x: 5, y: 5 }, name: "a" }]);
    performUndo(1);
    expect(workerState.worldObject.chests.chests).toEqual([{ position: { x: 5, y: 5 }, name: "b" }]);
});

test("a fill stays inside the selection and connected tiles", () => {
    for (let x = 0; x < 20; x++)
        for (let y = 0; y < 20; y++) tiles.setTile(x, y, x === 10 ? { blockId: 7 } : {});
    editTiles({
        editType: "floodfill", tileEditArgs: [5, 5], layer: LAYERS.TILES,
        selection: { x1: 2, y1: 3, x2: 15, y2: 12 }, editBlockId: true, blockId: 9
    }, 1);
    for (let x = 0; x < 20; x++)
        for (let y = 0; y < 20; y++)
            expect(tiles.getTile(x, y).blockId).toBe(x >= 2 && x < 10 && y >= 3 && y <= 12 ? 9 : x === 10 ? 7 : undefined);
});

test("clearing an empty area adds no step", () => {
    clearSelection({ x1: 0, y1: 0, x2: 9, y2: 9 }, 1);
    clearSelection({ x1: 0, y1: 0, x2: 9, y2: 9 }, 1);
    performUndo(1);
    expect(history().canUndo).toBe(false);
});

test("cut tiles can be pasted back", () => {
    const before = snapshot(), chests = workerState.worldObject.chests.chests;
    cutSelection({ x1: 2, y1: 2, x2: WIDTH + 50, y2: HEIGHT + 50 }, 1);
    expect(workerState.worldObject.chests.chests).toEqual([]);
    pasteClipboard({ anchorX: 2, anchorY: 2 }, 1);
    expect(same(snapshot(), before)).toBe(true);
    expect(workerState.worldObject.chests.chests).toEqual(chests);
});

test("copying nothing but the area outside the world leaves nothing to paste", () => {
    const before = snapshot();
    copySelection({ x1: 0, y1: 0, x2: 9, y2: 9 }, 1);
    copySelection({ x1: WIDTH, y1: 0, x2: WIDTH + 9, y2: 9 }, 1);
    pasteClipboard({ anchorX: 20, anchorY: 21 }, 1);
    expect(same(snapshot(), before)).toBe(true);
});

test("a cut that fails to copy clears nothing", () => {
    const before = snapshot();
    const clone = vi.spyOn(globalThis, "structuredClone").mockImplementation(() => { throw new Error("out of memory"); });
    expect(() => cutSelection({ x1: 0, y1: 0, x2: 9, y2: 9 }, 1)).toThrow();
    clone.mockRestore();
    expect(same(snapshot(), before)).toBe(true);
    expect(workerState.worldObject.chests.chests).toHaveLength(1);
});

test("a selection past the edge of the world clears only tiles inside", () => {
    const before = snapshot();
    clearSelection({ x1: WIDTH - 2, y1: 0, x2: WIDTH + 50, y2: HEIGHT + 50 }, 1);
    expect(tiles.getTile(WIDTH - 3, 1)).not.toEqual({});
    expect(tiles.getTile(WIDTH - 2, 1)).toEqual({});
    performUndo(1);
    expect(same(snapshot(), before)).toBe(true);
});

test("a new edit drops the redo steps", () => {
    place([[0, 1]], 2);
    finalizeUndo(1);
    performUndo(1);
    place([[0, 2]], 3);
    finalizeUndo(1);

    expect(history()).toMatchObject({ canUndo: true, canRedo: false });
    performRedo(1);
    expect(block(0, 1)).toBe(1);
});

test("undo ends the step being recorded", () => {
    place([[0, 1]], 2);
    performUndo(1);
    expect(block(0, 1)).toBe(1);
});

test("keeps the last 50 steps", () => {
    for (let n = 0; n < 60; n++) {
        place([[0, 1]], 100 + n);
        finalizeUndo(1);
    }
    for (let n = 0; n < 60; n++) performUndo(1);
    expect(block(0, 1)).toBe(109);
});

describe("eraser", () => {
    const ERASE = {
        editBlockId: true, blockId: "delete", editBlockColor: true, blockColor: "delete",
        editWallId: true, wallId: "delete", editWallColor: true, wallColor: "delete",
        editLiquidAmount: true, liquidAmount: 0,
        editWireRed: true, editWireGreen: true, editWireBlue: true, editWireYellow: true
    };
    const full = { blockId: 1, blockColor: 5, wallId: 4, wallColor: 6, wireRed: true, wireYellow: true };
    const { blockId, blockColor, wallId, wallColor, ...wires } = full;

    test.each([
        ["Tiles", LAYERS.TILES, { wallId, wallColor, ...wires }],
        ["Walls", LAYERS.WALLS, { blockId, blockColor, ...wires }],
        ["Wires", LAYERS.WIRES, { blockId, blockColor, wallId, wallColor }],
        ["Tiles paint", LAYERS.TILEPAINT, { blockId, wallId, wallColor, ...wires }],
        ["Walls paint", LAYERS.WALLPAINT, { blockId, blockColor, wallId, ...wires }],
        ["All", [LAYERS.TILES, LAYERS.WALLS, LAYERS.LIQUIDS, LAYERS.WIRES], {}]
    ])("%s", (_, layer, expected) => {
        tiles.setTile(3, 3, full);
        edit([[3, 3]], ERASE, layer);
        expect(tiles.getTile(3, 3)).toEqual(expected);
    });

    test("erasing a chest removes its contents, and undo brings them back", () => {
        edit([[4, 5], [5, 5]], ERASE, LAYERS.TILES);
        finalizeUndo(1);
        expect(workerState.worldObject.chests.chests).toEqual([]);
        performUndo(1);
        expect(workerState.worldObject.chests.chests).toHaveLength(1);

        edit([[5, 5]], ERASE, LAYERS.WALLS);
        expect(workerState.worldObject.chests.chests).toHaveLength(1);
    });

    test("clearing an erased tile is not an edit", () => {
        tiles.setTile(3, 3, { blockId: 7 });
        edit([[3, 3]], ERASE, LAYERS.TILES);
        finalizeUndo(1);
        place([[0, 1]], 2);
        finalizeUndo(1);
        performUndo(1);
        clearSelection({ x1: 3, y1: 3, x2: 3, y2: 3 }, 1);
        expect(history().canRedo).toBe(true);
    });

    test("Liquids", () => {
        tiles.setTile(3, 3, { liquidType: 2, liquidAmount: 80 });
        edit([[3, 3]], ERASE, LAYERS.LIQUIDS);
        expect(tiles.getTile(3, 3)).toEqual({});

        tiles.setTile(3, 3, { blockId: 1, liquidType: 2, liquidAmount: 80 });
        edit([[3, 3]], ERASE, LAYERS.LIQUIDS);
        expect(tiles.getTile(3, 3)).toEqual({ blockId: 1 });
    });
});
