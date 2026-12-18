import workerState from "../../workerState.js";
import { DirtyChunks } from "../../../utils/rendering/worldRenderer.js";
import { postPixels } from "./pixels.js";

const MAX_STEPS = 50;
const MAX_BYTES = 256 * 1024 * 1024;
const BLOCK_SIZE = 65536;

const TILE_COLUMNS = ["blockId", "frameX", "frameY", "blockColor", "wallId", "wallColor", "liquidAmount", "liquidType", "flags"];
const CONTAINERS = [["chests", "chests"], ["signs", "signs"], ["tileEntities", "entities"]];

/**
 * A step holds the tile indices it changed and the old values of each changed column, in blocks
 * of up to BLOCK_SIZE tiles, and the old container lists when those changed. Undo swaps these
 * values with the world's, which turns the same step into its redo.
 */
let undoSteps = [];
let redoSteps = [];

// The step being recorded: first value of every tile about to change, in order of first change
let pending = null;

export function resetHistory() {
    undoSteps = [];
    redoSteps = [];
    pending = null;
    postHistory();
}

function postHistory() {
    postMessage({ action: "HISTORY", canUndo: undoSteps.length > 0, canRedo: redoSteps.length > 0 });
}

function getPending(columns = TILE_COLUMNS) {
    return pending ??= {
        columns,
        blocks: [],
        saved: new Uint8Array(Math.ceil(workerState.worldObject.tiles.count / 8)), // a bit per tile
        containers: null
    };
}

// Optional start of a step, for edits of the whole world that only change some columns
export function beginStep(columns) {
    commitStep();
    getPending(columns);
}

/**
 * Must be called before a tile is modified. Only its first call for a tile within a step counts.
 * @param {number} i - Tile index
 */
export function saveTile(i) {
    const step = getPending();
    const bit = 1 << (i & 7);
    if (step.saved[i >> 3] & bit) return;
    step.saved[i >> 3] |= bit;

    let block = step.blocks.at(-1);
    if (!block || block.count === BLOCK_SIZE) {
        const { tiles } = workerState.worldObject;
        block = {
            count: 0,
            indices: new Uint32Array(BLOCK_SIZE),
            columns: step.columns.map(name => ({ name, old: new tiles[name].constructor(BLOCK_SIZE), current: tiles[name] }))
        };
        step.blocks.push(block);
    }

    const k = block.count++;
    block.indices[k] = i;
    for (let c = 0; c < block.columns.length; c++)
        block.columns[c].old[k] = block.columns[c].current[i];
}

const getContainers = () => CONTAINERS.map(([section, list]) => workerState.worldObject[section]?.[list]);

// Must be called before container lists are modified. The lists have to be replaced, not changed in place.
export function saveContainers() {
    getPending().containers ??= getContainers();
}

// Keeps only the tiles and columns of a block that changed
function compact({ count, indices, columns }) {
    const changed = new Uint8Array(count);
    const changedColumns = columns.filter(({ old, current }) => {
        let any = false;
        for (let k = 0; k < count; k++)
            if (old[k] !== current[indices[k]]) {
                changed[k] = 1;
                any = true;
            }
        return any;
    });

    const keepChanged = (values) => values.subarray(0, count).filter((_, k) => changed[k]);
    return {
        indices: keepChanged(indices),
        columns: changedColumns.map(({ name, old }) => [name, keepChanged(old)])
    };
}

const blockBytes = ({ indices, columns }) =>
    columns.reduce((sum, [, values]) => sum + values.byteLength, indices.byteLength);

// Ends the step being recorded. A step that changed nothing is dropped.
export function commitStep() {
    if (!pending) return;

    const { containers } = pending;
    const blocks = pending.blocks.map(compact).filter(({ indices }) => indices.length > 0);
    pending = null;

    const containersChanged = containers?.some((list, n) => {
        const current = getContainers()[n];
        return list !== current && (list.length !== current.length || list.some((item, k) => item !== current[k]));
    });
    if (!blocks.length && !containersChanged) return;

    const step = {
        blocks,
        containers: containersChanged ? containers : null,
        bytes: blocks.reduce((sum, block) => sum + blockBytes(block), 0)
    };

    undoSteps.push(step);
    redoSteps = [];

    let bytes = undoSteps.reduce((sum, { bytes }) => sum + bytes, 0);
    while (undoSteps.length > 1 && (undoSteps.length > MAX_STEPS || bytes > MAX_BYTES))
        bytes -= undoSteps.shift().bytes;

    postHistory();
}

export function finalizeUndo(messageId) {
    commitStep();
    postMessage({ action: "RETURN_DONE", messageId });
}

// Tile indices of all chests, signs and tile entities
export function getContainerTiles() {
    const { tiles } = workerState.worldObject;
    return new Set(getContainers().flatMap(list => (list ?? []).map(({ position }) => tiles.index(position.x, position.y))));
}

/**
 * Removes the chests, signs and tile entities on the given tiles
 * @param {Set<number>} indices - Tile indices
 */
export function removeContainers(indices) {
    const { worldObject } = workerState;
    const isRemoved = ({ position }) => indices.has(worldObject.tiles.index(position.x, position.y));

    for (const [section, list] of CONTAINERS) {
        if (!worldObject[section]?.[list]?.some(isRemoved)) continue;
        saveContainers();
        worldObject[section][list] = worldObject[section][list].filter(item => !isRemoved(item));
    }
}

function swapWithWorld({ blocks, containers }) {
    const { worldObject } = workerState;

    for (const { indices, columns } of blocks)
        for (const [name, values] of columns) {
            const current = worldObject.tiles[name];
            for (let k = 0; k < indices.length; k++) {
                const value = current[indices[k]];
                current[indices[k]] = values[k];
                values[k] = value;
            }
        }

    if (containers) {
        const current = getContainers();
        CONTAINERS.forEach(([section, list], n) => {
            if (worldObject[section]) worldObject[section][list] = containers[n];
            containers[n] = current[n];
        });
    }
}

function move(from, to, messageId) {
    const step = from.pop();
    if (!step) {
        postMessage({ action: "RETURN_DONE", messageId });
        return;
    }

    swapWithWorld(step);
    to.push(step);

    const { height } = workerState.worldObject.tiles;
    const dirty = new DirtyChunks();
    for (const { indices } of step.blocks)
        for (const i of indices)
            dirty.add(Math.floor(i / height), i % height);
    postPixels(dirty.rects());

    postHistory();
    postMessage({ action: "RETURN_DONE", messageId });
}

export function performUndo(messageId) {
    commitStep();
    move(undoSteps, redoSteps, messageId);
}

export function performRedo(messageId) {
    commitStep();
    move(redoSteps, undoSteps, messageId);
}
