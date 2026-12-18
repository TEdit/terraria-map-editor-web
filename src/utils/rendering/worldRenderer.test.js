import { TileData } from "terraria-world-file";

import LAYERS from "../dbs/LAYERS.js";
import colors from "../dbs/colors.js";
import { blend, renderRect, DirtyChunks, worldRects } from "./worldRenderer.js";

const header = { maxTilesX: 4, maxTilesY: 300, worldSurface: 50, rockLayer: 80 };
const all = Object.fromEntries(Object.values(LAYERS).map(layer => [layer, true]));
const only = (...layers) => Object.fromEntries(layers.map(layer => [layer, true]));

function pixel(tile, visible = all, x = 1, y = 60) {
    const tiles = new TileData(header.maxTilesX, header.maxTilesY);
    tiles.setTile(x, y, tile);
    return Array.from(new Uint8Array(renderRect({ header, tiles }, visible, { x, y, width: 1, height: 1 })));
}
const rgba = ({ r, g, b, a }) => [r, g, b, a];

test("background by depth", () => {
    const background = colors[LAYERS.BACKGROUND];
    expect(pixel({}, all, 0, 0)).toEqual(rgba(background.skyGradient[0]));
    expect(pixel({}, all, 0, 60)).toEqual(rgba(background.ground));
    expect(pixel({}, all, 0, 90)).toEqual(rgba(background.cavern));
    expect(pixel({}, all, 0, 250)).toEqual(rgba(background.underworld));
});

test("paint is blended with the block color", () => {
    const plain = pixel({ blockId: 1 });
    const painted = pixel({ blockId: 1, blockColor: 1 });
    const paint = colors[LAYERS.TILEPAINT][1];
    const expected = ["r", "g", "b"].map((channel, n) => paint[channel] * 211 / 255 + plain[n] * 44 / 255);
    expected.forEach((value, n) => expect(Math.abs(painted[n] - value)).toBeLessThanOrEqual(1));
});

test("hiding a layer shows what is under it", () => {
    const tile = { blockId: 1, blockColor: 1, wallId: 4 };
    expect(pixel(tile, { ...all, [LAYERS.TILEPAINT]: false })).toEqual(pixel({ blockId: 1, wallId: 4 }));
    expect(pixel(tile, { ...all, [LAYERS.TILES]: false })).toEqual(pixel({ wallId: 4 }));
    expect(pixel(tile, {})).toEqual([0, 0, 0, 0]);
});

test("special paints change the block color", () => {
    const plain = pixel({ blockId: 2 });
    expect(pixel({ blockId: 2, blockColor: 29 })).not.toEqual(plain);
    expect(pixel({ blockId: 2, blockColor: 30 })).not.toEqual(plain);
    expect(pixel({ blockId: 2, blockColor: 31 })).toEqual(plain);
});

test("wires and liquids are visible", () => {
    expect(pixel({ wireRed: true }, only(LAYERS.WIRES))).toEqual(rgba(colors[LAYERS.WIRES].red));
    expect(pixel({ liquidType: 2, liquidAmount: 255 })).toEqual(rgba(colors[LAYERS.LIQUIDS][2]));
});

test("blocks with several colors use the position", () => {
    expect(pixel({ blockId: 160 }, all, 1, 60)).not.toEqual(pixel({ blockId: 160 }, all, 1, 61));
});

test("blending with a transparent color keeps the other one", () => {
    expect(blend(0, 0x64ff0000)).toBe(0x64ff0000);
    expect(blend(0xff123456, 0x00ffffff)).toBe(0xff123456);
});

test("dirty chunks stay close to the changes", () => {
    const dirty = new DirtyChunks();
    dirty.add(3, 4);
    dirty.add(8000, 2000);
    dirty.add(5, 4);
    expect(dirty.rects()).toEqual([
        { x: 3, y: 4, width: 3, height: 1 },
        { x: 8000, y: 2000, width: 1, height: 1 }
    ]);
});

test("world rectangles cover every tile once", () => {
    const area = worldRects({ maxTilesX: 4200, maxTilesY: 1200 }).reduce((sum, { width, height }) => sum + width * height, 0);
    expect(area).toBe(4200 * 1200);
});
