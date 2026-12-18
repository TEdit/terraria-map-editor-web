/**
 * Turns world tiles into the one blended image that the editor shows.
 * Runs in the worker, next to the tiles. Every redraw goes through renderRect, so a
 * loaded, edited, undone or pasted tile always gets the same color.
 */

import { TileFlag } from "terraria-world-file";

import colors from "../dbs/colors.js";
import LAYERS from "../dbs/LAYERS.js";
import { getTileColor, getPaintColor } from "./tileRenderer.js";

const CHUNK_SIZE = 256;

// Colors are packed as 0xAABBGGRR, which a Uint32Array over RGBA bytes stores in the right order
const pack = ({ r, g, b, a }) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

// Draws a packed color over another one, like drawing one canvas over another
export function blend(under, over) {
    const overA = over >>> 24;
    const underA = under >>> 24;
    if (overA === 255 || underA === 0) return over;
    if (overA === 0) return under;

    const a = overA + underA * (255 - overA) / 255;
    const mix = (shift) => {
        const o = (over >>> shift) & 255;
        const u = (under >>> shift) & 255;
        return Math.round(u + (o - u) * overA / a);
    };
    return ((Math.round(a) << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0;
}

/**
 * Color of a block or wall with its paint and coating, cached for ids that have a single color.
 * The other ids depend on the sprite frame and the position.
 */
function createColorLookup(layer, paintLayer) {
    const ids = Math.max(...Object.keys(colors[layer])) + 1;
    const cache = new Uint32Array(ids * 32 * 4);

    return (id, paint, invisible, fullBright, showPaint, x, y, frameX, frameY) => {
        const base = colors[layer][id];
        if (!base) return 0;

        if (!showPaint || paint > 31) paint = 0;
        const key = (id * 32 + paint) * 4 + (invisible ? 2 : 0) + (fullBright ? 1 : 0);
        const single = base.r !== undefined;
        if (single && cache[key] !== 0) return cache[key];

        let color = pack(getTileColor(layer, id, { paint, invisible, fullBright, x, y, frameX, frameY }));
        const paintColor = getPaintColor(paintLayer, paint);
        if (paintColor) color = blend(color, pack(paintColor));

        if (single) cache[key] = color;
        return color;
    };
}

const blockColor = createColorLookup(LAYERS.TILES, LAYERS.TILEPAINT);
const wallColor = createColorLookup(LAYERS.WALLS, LAYERS.WALLPAINT);

const liquidColors = [0, 1, 2, 3, 4].map(type => type ? pack(colors[LAYERS.LIQUIDS][type]) : 0);
// A tile with several wires shows the first match
const wireColors = [
    [TileFlag.WIRE_YELLOW, pack(colors[LAYERS.WIRES].yellow)],
    [TileFlag.WIRE_BLUE, pack(colors[LAYERS.WIRES].blue)],
    [TileFlag.WIRE_GREEN, pack(colors[LAYERS.WIRES].green)],
    [TileFlag.WIRE_RED, pack(colors[LAYERS.WIRES].red)]
];

function backgroundColor(y, { worldSurface, rockLayer, maxTilesY }) {
    const { skyGradient: [top, bottom], ground, cavern, underworld } = colors[LAYERS.BACKGROUND];

    if (y < worldSurface) {
        const mix = (channel) => top[channel] + y / worldSurface * (bottom[channel] - top[channel]);
        return pack({ r: Math.round(mix("r")), g: Math.round(mix("g")), b: Math.round(mix("b")), a: 255 });
    }
    if (y < rockLayer) return pack(ground);
    return pack(y < maxTilesY - 200 ? cavern : underworld);
}

/**
 * Renders a rectangle of the world
 *
 * @param {{header: Object, tiles: TileData}} world
 * @param {Object} visible - LAYERS value -> boolean
 * @param {{x: number, y: number, width: number, height: number}} rect
 * @returns {ArrayBuffer} RGBA pixels
 */
export function renderRect({ header, tiles }, visible, rect) {
    const pixels = new Uint32Array(rect.width * rect.height);
    const { blockId, blockColor: blockPaint, wallId, wallColor: wallPaint, liquidType, frameX, frameY, flags } = tiles;

    const background = new Uint32Array(rect.height);
    if (visible[LAYERS.BACKGROUND])
        for (let dy = 0; dy < rect.height; dy++)
            background[dy] = backgroundColor(rect.y + dy, header);

    const showWalls = visible[LAYERS.WALLS], showWallPaint = visible[LAYERS.WALLPAINT];
    const showTiles = visible[LAYERS.TILES], showTilePaint = visible[LAYERS.TILEPAINT];
    const showLiquids = visible[LAYERS.LIQUIDS], showWires = visible[LAYERS.WIRES];
    const anyWire = TileFlag.WIRE_RED | TileFlag.WIRE_GREEN | TileFlag.WIRE_BLUE | TileFlag.WIRE_YELLOW;

    for (let dx = 0; dx < rect.width; dx++) {
        const x = rect.x + dx;
        let i = tiles.index(x, rect.y);

        for (let dy = 0; dy < rect.height; dy++, i++) {
            const y = rect.y + dy;
            const f = flags[i];
            let color = background[dy];

            if (showWalls && wallId[i] !== 0)
                color = blend(color, wallColor(wallId[i], wallPaint[i],
                    f & TileFlag.INVISIBLE_WALL, f & TileFlag.FULL_BRIGHT_WALL, showWallPaint, x, y, 0, 0));

            if (showTiles && (f & TileFlag.IS_BLOCK_ACTIVE))
                color = blend(color, blockColor(blockId[i], blockPaint[i],
                    f & TileFlag.INVISIBLE_BLOCK, f & TileFlag.FULL_BRIGHT_BLOCK, showTilePaint, x, y, frameX[i], frameY[i]));

            if (showLiquids && liquidType[i] !== 0)
                color = blend(color, liquidColors[liquidType[i]]);

            if (showWires && (f & anyWire))
                color = blend(color, wireColors.find(([flag]) => f & flag)[1]);

            pixels[dy * rect.width + dx] = color;
        }
    }

    return pixels.buffer;
}

/**
 * Collects changed tiles as one bounding rectangle per chunk, so a redraw stays
 * close to what changed however far apart the changes are.
 */
export class DirtyChunks {
    #chunks = new Map();
    #lastKey = -1;
    #last = null;

    add(x, y) {
        const key = Math.floor(x / CHUNK_SIZE) * 65536 + Math.floor(y / CHUNK_SIZE);
        if (key !== this.#lastKey) {
            this.#lastKey = key;
            this.#last = this.#chunks.get(key);
            if (!this.#last) {
                this.#last = { x1: x, y1: y, x2: x, y2: y };
                this.#chunks.set(key, this.#last);
            }
        }

        const chunk = this.#last;
        if (x < chunk.x1) chunk.x1 = x;
        if (x > chunk.x2) chunk.x2 = x;
        if (y < chunk.y1) chunk.y1 = y;
        if (y > chunk.y2) chunk.y2 = y;
    }

    rects() {
        return Array.from(this.#chunks.values(), ({ x1, y1, x2, y2 }) =>
            ({ x: x1, y: y1, width: x2 - x1 + 1, height: y2 - y1 + 1 }));
    }
}

// Every chunk of the world
export function worldRects({ maxTilesX, maxTilesY }) {
    const rects = [];
    for (let x = 0; x < maxTilesX; x += CHUNK_SIZE)
        for (let y = 0; y < maxTilesY; y += CHUNK_SIZE)
            rects.push({
                x,
                y,
                width: Math.min(CHUNK_SIZE, maxTilesX - x),
                height: Math.min(CHUNK_SIZE, maxTilesY - y)
            });
    return rects;
}
