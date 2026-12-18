import LAYERS from "../utils/dbs/LAYERS.js";

const defaults = {
    layer: LAYERS.TILES,
    size: [6, 6],
    id: null,
    ordered: false,
    locked: true,
    worldPoint: "Spawn point",
    brushShape: "square",
    radius: 500,  // Default radius for bucket fill (500 tiles)

    // Tile editing options - defines which properties to apply during tile editing
    tileEditOptions: {
        // Layer/mode - determines which properties get applied during edits
        layer: LAYERS.TILES,

        // Block/Tile properties
        blockId: 0, // dirt, the first block of the list
        editBlockId: true,  // Default: edit the tile ID
        editBlockColor: false,
        blockColor: 0,
        editSlope: false,
        slope: undefined,

        // Block coatings (v269+ / 1.4.4+)
        editInvisibleBlock: false,
        invisibleBlock: false,
        editFullBrightBlock: false,
        fullBrightBlock: false,

        // Wall properties
        wallId: 1, // stone wall, the first wall of the list
        editWallId: true,  // Default: edit the wall ID
        editWallColor: false,
        wallColor: 0,

        // Wall coatings (v269+ / 1.4.4+)
        editInvisibleWall: false,
        invisibleWall: false,
        editFullBrightWall: false,
        fullBrightWall: false,

        // Wire properties
        wireRed: false,
        editWireRed: false,
        wireGreen: false,
        editWireGreen: false,
        wireBlue: false,
        editWireBlue: false,
        wireYellow: false,
        editWireYellow: false,

        // Actuator properties (only valid when blockId > 0)
        editActuator: false,
        actuator: false,
        editActuated: false,
        actuated: false,

        // Liquid properties
        editLiquidType: false,
        liquidType: 1,
        editLiquidAmount: false,
        liquidAmount: 255,

        // Block/liquid interaction
        overwriteLiquids: true
    }
};

const withoutEmpty = (options = {}) =>
    Object.fromEntries(Object.entries(options).filter(([, value]) => value !== null && value !== undefined));

/**
 * The saved tool options, with defaults for what is missing. Without a block or wall ID the tools
 * draw nothing, although the lists show their first entry as selected.
 */
export function loadOptionbar(saved) {
    // Older versions only saved the ID of the current layer
    const id = parseInt(saved?.id);
    const legacy = {};
    if (id >= 0 && [LAYERS.TILES, LAYERS.TILEPAINT].includes(saved.layer)) legacy.blockId = id;
    if (id > 0 && [LAYERS.WALLS, LAYERS.WALLPAINT].includes(saved.layer)) legacy.wallId = id;

    return {
        ...defaults,
        ...withoutEmpty(saved),
        tileEditOptions: { ...defaults.tileEditOptions, ...legacy, ...withoutEmpty(saved?.tileEditOptions) }
    };
}

// The layers only the eraser has, and what the other tools use in their place
const ERASER_LAYERS = {
    [LAYERS.TILEPAINT]: LAYERS.TILES,
    [LAYERS.WALLPAINT]: LAYERS.WALLS,
    100: LAYERS.TILES // All
};

// Tools that don't use the layer, such as move, leave it as it is for the eraser
const LAYER_TOOLS = ["pencil", "bucket", "picker"];

export const getToolLayer = (tool, layer) => LAYER_TOOLS.includes(tool) ? ERASER_LAYERS[layer] ?? layer : layer;
