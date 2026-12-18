/**
 * A stroke is one press, drag and release of the pencil or eraser.
 * Its tiles go to the worker, which edits them and sends back the new pixels.
 * The whole stroke is one undo step.
 */

import Main from "../main.js";

import store from "../../state/store.js";
import { stateChange } from "../../state/state.js";

import { drawLine, fillEllipseCentered, fillRectangleCentered } from "../../utils/geometry/index.js";
import { isInSelection } from "../../utils/selection.js";

let stroke = null;

/**
 * Get brush tiles based on shape and size
 */
export function getBrushTiles(center, size, shape) {
    const [width, height] = Array.isArray(size) ? size : [size, size];

    const points = shape === "circle" || shape === "ellipse"
        ? fillEllipseCentered(center, { x: Math.floor(width / 2), y: Math.floor(height / 2) })
        : fillRectangleCentered(center, { x: width, y: height });

    return points.map(({ x, y }) => [x, y]);
}

const mousePoint = () => ({ x: Main.mousePosImageX, y: Main.mousePosImageY });

/**
 * Starts a stroke at the mouse position
 * @param {Object} options - Tile edit options applied to every tile of the stroke
 * @param {number|number[]} layer - Layer or layers to edit
 */
export function beginStroke(options, layer) {
    endStroke();
    if (!Main.state.canvas.running) return;

    stroke = { options: { ...options, layer }, last: mousePoint(), seen: new Set(), tiles: [], busy: false };
    store.dispatch(stateChange(["status", "loading"], true));
    stamp([stroke.last]);
}

// Draws from the last position to the mouse position
export function extendStroke() {
    if (!stroke) return;

    const point = mousePoint();
    stamp(drawLine(stroke.last, point));
    stroke.last = point;
}

/**
 * Ends the stroke. Everything left is sent right away, and the worker handles messages in order,
 * so whatever comes next can't get in between.
 */
export function endStroke() {
    if (!stroke) return;

    if (stroke.tiles.length > 0) send(stroke);
    stroke = null;

    Main.workerInterfaces.finalizeUndo().catch(error => console.error("Ending the stroke failed:", error));
    store.dispatch(stateChange(["status", "loading"], false));
}

function stamp(points) {
    const { size, brushShape } = Main.state.optionbar;
    const { maxTilesX, maxTilesY } = Main.state.canvas.worldObject.header;

    for (const point of points)
        for (const [x, y] of getBrushTiles(point, size, brushShape)) {
            if (x < 0 || y < 0 || x >= maxTilesX || y >= maxTilesY) continue;

            const key = x * maxTilesY + y;
            if (stroke.seen.has(key) || !isInSelection(x, y, Main.state.selection)) continue;

            stroke.seen.add(key);
            stroke.tiles.push([x, y]);
        }

    flush(stroke);
}

// One request at a time, so the tiles collect into bigger batches when the worker can't keep up
async function flush(stroke) {
    if (stroke.busy || stroke.tiles.length === 0) return;

    stroke.busy = true;
    await send(stroke);
    stroke.busy = false;
    flush(stroke);
}

function send(stroke) {
    const tileEditArgs = stroke.tiles;
    stroke.tiles = [];
    return Main.workerInterfaces.editTiles({ ...stroke.options, editType: "tileslist", tileEditArgs })
        .catch(error => console.error("Drawing failed:", error));
}
