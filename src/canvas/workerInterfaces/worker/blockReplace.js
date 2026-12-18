import workerState from "../../workerState.js";

import LAYERS from "../../../utils/dbs/LAYERS.js";
import { DirtyChunks } from "../../../utils/rendering/worldRenderer.js";
import { TileFlag } from "terraria-world-file";
import { commitStep, saveTile } from "./undo.js";
import { postPixels } from "./pixels.js";

const WIRE_FLAGS = {
    red: TileFlag.WIRE_RED,
    blue: TileFlag.WIRE_BLUE,
    green: TileFlag.WIRE_GREEN,
    yellow: TileFlag.WIRE_YELLOW
};

function matches(tiles, i, { layer, id }) {
    switch (layer) {
        case LAYERS.TILES: return tiles.hasBlock(i) && tiles.blockId[i] == id;
        case LAYERS.WALLS: return tiles.wallId[i] !== 0 && tiles.wallId[i] == id;
        case LAYERS.WIRES: return (tiles.flags[i] & WIRE_FLAGS[id]) !== 0;
        case LAYERS.LIQUIDS: return tiles.liquidType[i] !== 0 && tiles.liquidType[i] == id;
        default: return false;
    }
}

function clear(tiles, i, { layer, id }) {
    switch (layer) {
        case LAYERS.TILES:
            tiles.flags[i] &= ~(TileFlag.IS_BLOCK_ACTIVE | TileFlag.SLOPE_MASK);
            tiles.blockId[i] = 0;
            tiles.frameX[i] = 0;
            tiles.frameY[i] = 0;
            tiles.blockColor[i] = 0;
            break;
        case LAYERS.WALLS:
            tiles.wallId[i] = 0;
            tiles.wallColor[i] = 0;
            break;
        case LAYERS.WIRES:
            tiles.flags[i] &= ~WIRE_FLAGS[id];
            break;
        case LAYERS.LIQUIDS:
            tiles.liquidType[i] = 0;
            tiles.liquidAmount[i] = 0;
            break;
    }
}

function place(tiles, i, { layer, id }, liquidAmount) {
    switch (layer) {
        case LAYERS.TILES:
            tiles.blockId[i] = parseInt(id);
            tiles.flags[i] |= TileFlag.IS_BLOCK_ACTIVE;
            break;
        case LAYERS.WALLS:
            tiles.wallId[i] = parseInt(id);
            break;
        case LAYERS.WIRES:
            tiles.flags[i] |= WIRE_FLAGS[id];
            break;
        case LAYERS.LIQUIDS:
            tiles.liquidType[i] = id;
            tiles.liquidAmount[i] = liquidAmount;
            break;
    }
}

export default function({ from, to }, messageId) {
    const { tiles } = workerState.worldObject;
    const dirty = new DirtyChunks();

    commitStep();

    let lastPercent = 0;
    for (let x = 0; x < tiles.width; x++) {
        const percent = Math.floor((x + 1) / tiles.width * 100);
        if (percent > lastPercent) {
            lastPercent = percent;
            postMessage({ action: "RETURN_PROGRESS", messageId, percent });
        }

        for (let y = 0; y < tiles.height; y++) {
            const i = tiles.index(x, y);
            if (!matches(tiles, i, from)) continue;

            // One liquid replacing another keeps its amount
            const liquidAmount = from.layer == LAYERS.LIQUIDS ? tiles.liquidAmount[i] : 255;

            saveTile(i);
            clear(tiles, i, from);
            place(tiles, i, to, liquidAmount);
            dirty.add(x, y);
        }
    }

    commitStep();
    postPixels(dirty.rects());
    postMessage({ action: "RETURN_DONE", messageId });
}
