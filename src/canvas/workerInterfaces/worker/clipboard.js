import workerState from "../../workerState.js";
import { commitStep, saveContainers, saveTile } from "./undo.js";
import { postPixels } from "./pixels.js";

// A selection can reach past the edge of a world narrower than the view
function clampSelection({ x1, y1, x2, y2 }) {
    const { width, height } = workerState.worldObject.tiles;
    return { x1, y1, x2: Math.min(x2, width - 1), y2: Math.min(y2, height - 1) };
}

/**
 * Copy the selected region into the clipboard buffer.
 * Stores tiles as SoA typed arrays (column-major) plus chests, signs, and tile entities
 * with positions remapped to 0-based relative coordinates.
 */
function storeSelection(data) {
    const srcTiles = workerState.worldObject.tiles;
    const { x1, y1, x2, y2 } = clampSelection(data);
    if (x1 > x2 || y1 > y2) {
        workerState.clipboard = null;
        return;
    }

    const width = x2 - x1 + 1;
    const height = y2 - y1 + 1;
    const count = width * height;

    const clipboard = {
        width,
        height,
        tiles: {
            blockId: new Uint16Array(count),
            frameX: new Int16Array(count),
            frameY: new Int16Array(count),
            blockColor: new Uint8Array(count),
            wallId: new Uint16Array(count),
            wallColor: new Uint8Array(count),
            liquidAmount: new Uint8Array(count),
            liquidType: new Uint8Array(count),
            flags: new Uint16Array(count)
        },
        chests: [],
        signs: [],
        tileEntities: []
    };

    // Copy tile data (column-major layout matching TileData)
    for (let dx = 0; dx < width; dx++) {
        for (let dy = 0; dy < height; dy++) {
            const srcIdx = srcTiles.index(x1 + dx, y1 + dy);
            const dstIdx = dx * height + dy;
            clipboard.tiles.blockId[dstIdx] = srcTiles.blockId[srcIdx];
            clipboard.tiles.frameX[dstIdx] = srcTiles.frameX[srcIdx];
            clipboard.tiles.frameY[dstIdx] = srcTiles.frameY[srcIdx];
            clipboard.tiles.blockColor[dstIdx] = srcTiles.blockColor[srcIdx];
            clipboard.tiles.wallId[dstIdx] = srcTiles.wallId[srcIdx];
            clipboard.tiles.wallColor[dstIdx] = srcTiles.wallColor[srcIdx];
            clipboard.tiles.liquidAmount[dstIdx] = srcTiles.liquidAmount[srcIdx];
            clipboard.tiles.liquidType[dstIdx] = srcTiles.liquidType[srcIdx];
            clipboard.tiles.flags[dstIdx] = srcTiles.flags[srcIdx];
        }
    }

    // Copy chests in selection, remap positions to 0-based
    if (workerState.worldObject.chests?.chests) {
        clipboard.chests = workerState.worldObject.chests.chests
            .filter(c => c.position.x >= x1 && c.position.x <= x2 &&
                         c.position.y >= y1 && c.position.y <= y2)
            .map(c => ({
                ...structuredClone(c),
                position: { x: c.position.x - x1, y: c.position.y - y1 }
            }));
    }

    // Copy signs in selection
    if (workerState.worldObject.signs?.signs) {
        clipboard.signs = workerState.worldObject.signs.signs
            .filter(s => s.position.x >= x1 && s.position.x <= x2 &&
                         s.position.y >= y1 && s.position.y <= y2)
            .map(s => ({
                ...structuredClone(s),
                position: { x: s.position.x - x1, y: s.position.y - y1 }
            }));
    }

    // Copy tile entities in selection
    if (workerState.worldObject.tileEntities?.entities) {
        clipboard.tileEntities = workerState.worldObject.tileEntities.entities
            .filter(e => e.position.x >= x1 && e.position.x <= x2 &&
                         e.position.y >= y1 && e.position.y <= y2)
            .map(e => ({
                ...structuredClone(e),
                position: { x: e.position.x - x1, y: e.position.y - y1 }
            }));
    }

    workerState.clipboard = clipboard;
}

export function copySelection(data, messageId) {
    storeSelection(data);
    postMessage({ action: "RETURN_DONE", messageId });
}

// One command, so that no other edit comes between the copy and the clear
export function cutSelection(data, messageId) {
    storeSelection(data);
    clearSelection(data, messageId);
}

// Returns the list with the copied items in it, in place of items at the same position.
// An item that is already there unchanged is kept, so that pasting it is not an edit.
function pasteContainers(list, copied, anchorX, anchorY) {
    const { maxTilesX, maxTilesY } = workerState.worldObject.header;

    for (const item of copied) {
        const x = item.position.x + anchorX;
        const y = item.position.y + anchorY;
        if (x < 0 || x >= maxTilesX || y < 0 || y >= maxTilesY) continue;

        const pasted = { ...structuredClone(item), position: { x, y } };
        const isThere = ({ position }) => position.x === x && position.y === y;
        const current = list.filter(isThere);
        if (current.length === 1 && JSON.stringify(current[0]) === JSON.stringify(pasted)) continue;

        list = [...list.filter(other => !isThere(other)), pasted];
    }
    return list;
}

/**
 * Paste the clipboard buffer into the world at the given anchor position.
 */
export function pasteClipboard(data, messageId) {
    const { anchorX, anchorY } = data;
    const clipboard = workerState.clipboard;

    if (!clipboard) {
        postMessage({ action: "RETURN_DONE", messageId });
        return;
    }

    const dstTiles = workerState.worldObject.tiles;
    const maxX = workerState.worldObject.header.maxTilesX;
    const maxY = workerState.worldObject.header.maxTilesY;

    // The part of the clipboard that lands inside the world
    const x = Math.max(0, anchorX);
    const y = Math.max(0, anchorY);
    const area = {
        x,
        y,
        width: Math.min(maxX, anchorX + clipboard.width) - x,
        height: Math.min(maxY, anchorY + clipboard.height) - y
    };
    if (area.width <= 0 || area.height <= 0) {
        postMessage({ action: "RETURN_DONE", messageId });
        return;
    }

    commitStep();
    saveContainers();

    // Paste tile data
    for (let dx = 0; dx < clipboard.width; dx++) {
        for (let dy = 0; dy < clipboard.height; dy++) {
            const worldX = anchorX + dx;
            const worldY = anchorY + dy;
            if (worldX < 0 || worldX >= maxX || worldY < 0 || worldY >= maxY) continue;

            const srcIdx = dx * clipboard.height + dy;
            const dstIdx = dstTiles.index(worldX, worldY);

            saveTile(dstIdx);
            dstTiles.blockId[dstIdx] = clipboard.tiles.blockId[srcIdx];
            dstTiles.frameX[dstIdx] = clipboard.tiles.frameX[srcIdx];
            dstTiles.frameY[dstIdx] = clipboard.tiles.frameY[srcIdx];
            dstTiles.blockColor[dstIdx] = clipboard.tiles.blockColor[srcIdx];
            dstTiles.wallId[dstIdx] = clipboard.tiles.wallId[srcIdx];
            dstTiles.wallColor[dstIdx] = clipboard.tiles.wallColor[srcIdx];
            dstTiles.liquidAmount[dstIdx] = clipboard.tiles.liquidAmount[srcIdx];
            dstTiles.liquidType[dstIdx] = clipboard.tiles.liquidType[srcIdx];
            dstTiles.flags[dstIdx] = clipboard.tiles.flags[srcIdx];
        }
    }

    const { chests, signs, tileEntities } = workerState.worldObject;
    if (chests?.chests) chests.chests = pasteContainers(chests.chests, clipboard.chests, anchorX, anchorY);
    if (signs?.signs) signs.signs = pasteContainers(signs.signs, clipboard.signs, anchorX, anchorY);
    if (tileEntities?.entities) tileEntities.entities = pasteContainers(tileEntities.entities, clipboard.tileEntities, anchorX, anchorY);

    commitStep();
    postPixels([area]);
    postMessage({ action: "RETURN_DONE", messageId });
}

/**
 * Clear all tile data and remove containers in the selected region.
 */
export function clearSelection(data, messageId) {
    const { x1, y1, x2, y2 } = clampSelection(data);
    const tiles = workerState.worldObject.tiles;
    if (x1 > x2 || y1 > y2) {
        postMessage({ action: "RETURN_DONE", messageId });
        return;
    }
    const area = { x: x1, y: y1, width: x2 - x1 + 1, height: y2 - y1 + 1 };

    commitStep();
    saveContainers();

    for (let x = x1; x <= x2; x++) {
        for (let y = y1; y <= y2; y++) {
            const i = tiles.index(x, y);
            saveTile(i);
            tiles.blockId[i] = 0;
            tiles.frameX[i] = 0;
            tiles.frameY[i] = 0;
            tiles.blockColor[i] = 0;
            tiles.wallId[i] = 0;
            tiles.wallColor[i] = 0;
            tiles.liquidAmount[i] = 0;
            tiles.liquidType[i] = 0;
            tiles.flags[i] = 0;
        }
    }

    // Remove containers in the cleared area
    if (workerState.worldObject.chests?.chests) {
        workerState.worldObject.chests.chests =
            workerState.worldObject.chests.chests.filter(
                c => c.position.x < x1 || c.position.x > x2 ||
                     c.position.y < y1 || c.position.y > y2
            );
    }

    if (workerState.worldObject.signs?.signs) {
        workerState.worldObject.signs.signs =
            workerState.worldObject.signs.signs.filter(
                s => s.position.x < x1 || s.position.x > x2 ||
                     s.position.y < y1 || s.position.y > y2
            );
    }

    if (workerState.worldObject.tileEntities?.entities) {
        workerState.worldObject.tileEntities.entities =
            workerState.worldObject.tileEntities.entities.filter(
                e => e.position.x < x1 || e.position.x > x2 ||
                     e.position.y < y1 || e.position.y > y2
            );
    }

    commitStep();
    postPixels([area]);
    postMessage({ action: "RETURN_DONE", messageId });
}
