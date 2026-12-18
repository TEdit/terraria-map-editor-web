import workerState from "../../workerState.js";

import editableTiles from "../../../utils/dbs/editable-tiles.js";
import editableWalls from "../../../utils/dbs/editable-walls.js";
import { beginStep, commitStep, saveTile } from "./undo.js";
import { postPixels } from "./pixels.js";
import { worldRects } from "../../../utils/rendering/worldRenderer.js";

const arrayShuffle = (array) => {
    for (let i = array.length - 1; i > 0; i--){
        const j = Math.floor(Math.random() * i)
        const temp = array[i]
        array[i] = array[j]
        array[j] = temp
    }
    return array;
}

export default async function(data, messageId) {
    let swappedTileIds = {},
        swappedWallIds = {};

    const shuffledTileIdsArray = arrayShuffle(Object.keys(editableTiles));
    for (const id in editableTiles)
        swappedTileIds[id] = shuffledTileIdsArray.shift();

    const shuffledWallIdsArray = arrayShuffle(Object.keys(editableWalls));
    for (const id in editableWalls)
        swappedWallIds[id] = shuffledWallIdsArray.shift();

    const { tiles, header } = workerState.worldObject;

    beginStep(["blockId", "wallId"]);

    let lastPercent = 0;
    for (let x = 0; x < tiles.width; x++) {
        const percent = Math.floor((x + 1) / tiles.width * 100);
        if (percent > lastPercent) {
            lastPercent = percent;
            postMessage({ action: "RETURN_PROGRESS", messageId, percent });
        }

        for (let y = 0; y < tiles.height; y++) {
            const i = tiles.index(x, y);
            const newBlock = tiles.hasBlock(i) && swappedTileIds[tiles.blockId[i]];
            const newWall = tiles.wallId[i] !== 0 && swappedWallIds[tiles.wallId[i]];
            if (!newBlock && !newWall) continue;

            saveTile(i);
            if (newBlock) tiles.blockId[i] = parseInt(newBlock);
            if (newWall) tiles.wallId[i] = parseInt(newWall);
        }
    }

    commitStep();
    postPixels(worldRects(header));
    postMessage({ action: "RETURN_DONE", messageId });
}
