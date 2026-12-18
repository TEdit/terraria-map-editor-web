import LAYERS from "../utils/dbs/LAYERS.js";
import editableTiles from "../utils/dbs/editable-tiles.js";
import editableWalls from "../utils/dbs/editable-walls.js";
import { getToolLayer, loadOptionbar } from "./optionbar.js";

const firstBlock = parseInt(Object.keys(editableTiles)[0]);
const firstWall = parseInt(Object.keys(editableWalls)[0]);

test.each([
    ["nothing saved", undefined],
    ["options saved without a block", { tileEditOptions: { blockId: null, wallId: null } }],
    ["options of an old version", { layer: LAYERS.WALLS, size: [2, 2] }]
])("the block and wall shown in the lists are the ones drawn: %s", (_, saved) => {
    const { tileEditOptions } = loadOptionbar(saved);
    expect(tileEditOptions).toMatchObject({ blockId: firstBlock, editBlockId: true, wallId: firstWall, editWallId: true });
});

test.each([
    [LAYERS.TILES, { blockId: 7, wallId: firstWall }],
    [LAYERS.WALLS, { blockId: firstBlock, wallId: 7 }],
    [LAYERS.LIQUIDS, { blockId: firstBlock, wallId: firstWall }]
])("keeps the ID an older version saved for layer %i", (layer, expected) => {
    const saved = { layer, id: 7, tileEditOptions: { blockId: null, wallId: null } };
    expect(loadOptionbar(saved).tileEditOptions).toMatchObject(expected);
});

test("keeps what was saved", () => {
    const saved = { layer: LAYERS.WALLS, size: [2, 2], tileEditOptions: { blockId: 7, editBlockId: false, wallId: 5 } };
    expect(loadOptionbar(saved)).toMatchObject(saved);
});

test("layers of the eraser don't carry over to the other tools", () => {
    for (const tool of ["eraser", "move", "select", "worldPoint"])
        expect(getToolLayer(tool, LAYERS.TILEPAINT)).toBe(LAYERS.TILEPAINT);
    expect(getToolLayer("pencil", 100)).toBe(LAYERS.TILES);
    expect(getToolLayer("bucket", LAYERS.WALLPAINT)).toBe(LAYERS.WALLS);
    expect(getToolLayer("pencil", LAYERS.LIQUIDS)).toBe(LAYERS.LIQUIDS);
});
