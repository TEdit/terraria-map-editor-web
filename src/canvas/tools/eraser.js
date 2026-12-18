import Main from "../main.js";
import LAYERS from "../../utils/dbs/LAYERS.js";

import { beginStroke } from "./stroke.js";

// The "All" option, which only the eraser has
const ALL = 100;
const ALL_LAYERS = [LAYERS.TILES, LAYERS.WALLS, LAYERS.LIQUIDS, LAYERS.WIRES];

// The worker only applies the options that belong to the layers of the stroke
const ERASE_OPTIONS = {
    editBlockId: true,
    blockId: "delete",
    editBlockColor: true,
    blockColor: "delete",

    editWallId: true,
    wallId: "delete",
    editWallColor: true,
    wallColor: "delete",

    editLiquidAmount: true,
    liquidAmount: 0,

    editWireRed: true,
    editWireGreen: true,
    editWireBlue: true,
    editWireYellow: true
};

const onEraserDown = () => {
    const { layer } = Main.state.optionbar;
    beginStroke(ERASE_OPTIONS, layer === ALL ? ALL_LAYERS : layer);
}

export {
    onEraserDown
}
