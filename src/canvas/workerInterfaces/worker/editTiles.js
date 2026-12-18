import workerState from "../../workerState.js";

import LAYERS from "../../../utils/dbs/LAYERS.js";
import { TileFlag } from "terraria-world-file";
import { DirtyChunks } from "../../../utils/rendering/worldRenderer.js";
import { getContainerTiles, removeContainers, saveTile } from "./undo.js";
import { postPixels } from "./pixels.js";

/**
 * Apply tile edit options to a specific tile
 * @param {number} i - Tile index
 * @param {number} layer - Layer whose properties are applied
 * @param {Object} options - TileEditOptions object with property values and edit flags
 */
function applyTileEditOptions(i, layer, options) {
    const tiles = workerState.worldObject.tiles;

    // Apply block/tile ID (only on TILES layer)
    // blockId: null/undefined = no tile selected (no-op), "delete" = explicit erase
    if ((layer === LAYERS.TILES) && options.editBlockId && options.blockId !== undefined && options.blockId !== null) {
        if (options.blockId === "delete") {
            tiles.flags[i] &= ~(TileFlag.IS_BLOCK_ACTIVE | TileFlag.ACTUATOR | TileFlag.ACTUATED | TileFlag.INVISIBLE_BLOCK | TileFlag.FULL_BRIGHT_BLOCK | TileFlag.SLOPE_MASK);
            tiles.blockId[i] = 0;
            tiles.frameX[i] = 0;
            tiles.frameY[i] = 0;
            tiles.blockColor[i] = 0;
        } else {
            // If overwriteLiquids is off, skip placing block on tiles that have liquid
            if (options.overwriteLiquids === false && tiles.liquidAmount[i] > 0) {
                // Don't place block — preserve liquid
            } else {
                tiles.blockId[i] = parseInt(options.blockId);
                tiles.flags[i] |= TileFlag.IS_BLOCK_ACTIVE;
                tiles.frameX[i] = 0;  // Reset frame for new tile type
                tiles.frameY[i] = 0;
                // Overwrite liquids: clear liquid when placing a block
                if (options.overwriteLiquids !== false) {
                    tiles.liquidType[i] = 0;
                    tiles.liquidAmount[i] = 0;
                }
            }
        }
    }

    // Apply block paint color (only on TILES or TILEPAINT layer, and only if tile exists)
    if ((layer === LAYERS.TILES || layer === LAYERS.TILEPAINT) && options.editBlockColor && tiles.hasBlock(i)) {
        if (options.blockColor === null || options.blockColor === "delete") {
            tiles.blockColor[i] = 0;
        } else {
            tiles.blockColor[i] = parseInt(options.blockColor);
        }
    }

    // Apply slope (only on TILES layer, and only if tile exists)
    if ((layer === LAYERS.TILES) && options.editSlope && tiles.hasBlock(i)) {
        if (options.slope === null || options.slope === "delete" || options.slope === undefined) {
            tiles.setSlope(i, 0);
        } else {
            tiles.setSlope(i, options.slope);
        }
    }

    // Apply block coatings (only on TILES layer, and only if tile exists)
    if ((layer === LAYERS.TILES) && tiles.hasBlock(i)) {
        if (options.editInvisibleBlock) {
            if (options.invisibleBlock) {
                tiles.flags[i] |= TileFlag.INVISIBLE_BLOCK;
            } else {
                tiles.flags[i] &= ~TileFlag.INVISIBLE_BLOCK;
            }
        }

        if (options.editFullBrightBlock) {
            if (options.fullBrightBlock) {
                tiles.flags[i] |= TileFlag.FULL_BRIGHT_BLOCK;
            } else {
                tiles.flags[i] &= ~TileFlag.FULL_BRIGHT_BLOCK;
            }
        }
    }

    // Apply wall ID (only on WALLS layer)
    // wallId: null/undefined = no wall selected (no-op), "delete" = explicit erase
    if ((layer === LAYERS.WALLS) && options.editWallId && options.wallId !== undefined && options.wallId !== null) {
        if (options.wallId === "delete") {
            tiles.wallId[i] = 0;
            tiles.wallColor[i] = 0;
            tiles.flags[i] &= ~(TileFlag.INVISIBLE_WALL | TileFlag.FULL_BRIGHT_WALL);
        } else {
            tiles.wallId[i] = parseInt(options.wallId);
        }
    }

    // Apply wall paint color (only on WALLS or WALLPAINT layer, and only if wall exists)
    if ((layer === LAYERS.WALLS || layer === LAYERS.WALLPAINT) && options.editWallColor && tiles.wallId[i] !== 0) {
        if (options.wallColor === null || options.wallColor === "delete") {
            tiles.wallColor[i] = 0;
        } else {
            tiles.wallColor[i] = parseInt(options.wallColor);
        }
    }

    // Apply wall coatings (only on WALLS layer, and only if wall exists)
    if ((layer === LAYERS.WALLS) && tiles.wallId[i] !== 0) {
        if (options.editInvisibleWall) {
            if (options.invisibleWall) {
                tiles.flags[i] |= TileFlag.INVISIBLE_WALL;
            } else {
                tiles.flags[i] &= ~TileFlag.INVISIBLE_WALL;
            }
        }

        if (options.editFullBrightWall) {
            if (options.fullBrightWall) {
                tiles.flags[i] |= TileFlag.FULL_BRIGHT_WALL;
            } else {
                tiles.flags[i] &= ~TileFlag.FULL_BRIGHT_WALL;
            }
        }
    }

    // Apply actuator properties (only on TILES or WIRES layer, and only if tile exists)
    if ((layer === LAYERS.TILES || layer === LAYERS.WIRES) && tiles.hasBlock(i)) {
        if (options.editActuator) {
            if (options.actuator) {
                tiles.flags[i] |= TileFlag.ACTUATOR;
            } else {
                tiles.flags[i] &= ~TileFlag.ACTUATOR;
            }
        }

        if (options.editActuated) {
            if (options.actuated) {
                tiles.flags[i] |= TileFlag.ACTUATED;
            } else {
                tiles.flags[i] &= ~TileFlag.ACTUATED;
            }
        }
    }

    // Apply wire properties (only on WIRES layer)
    if (layer === LAYERS.WIRES) {
        if (options.editWireRed) {
            if (options.wireRed) {
                tiles.flags[i] |= TileFlag.WIRE_RED;
            } else {
                tiles.flags[i] &= ~TileFlag.WIRE_RED;
            }
        }

        if (options.editWireGreen) {
            if (options.wireGreen) {
                tiles.flags[i] |= TileFlag.WIRE_GREEN;
            } else {
                tiles.flags[i] &= ~TileFlag.WIRE_GREEN;
            }
        }

        if (options.editWireBlue) {
            if (options.wireBlue) {
                tiles.flags[i] |= TileFlag.WIRE_BLUE;
            } else {
                tiles.flags[i] &= ~TileFlag.WIRE_BLUE;
            }
        }

        if (options.editWireYellow) {
            if (options.wireYellow) {
                tiles.flags[i] |= TileFlag.WIRE_YELLOW;
            } else {
                tiles.flags[i] &= ~TileFlag.WIRE_YELLOW;
            }
        }
    }

    // Apply liquid properties (only on LIQUIDS layer)
    // Liquid is not placed on a tile with a block, but a world can have both, so it can be removed there
    const removesLiquid = options.editLiquidAmount && parseInt(options.liquidAmount) === 0;
    if (layer === LAYERS.LIQUIDS && (removesLiquid || !tiles.hasBlock(i))) {
        if (options.editLiquidType && options.liquidType !== undefined) {
            tiles.liquidType[i] = options.liquidType;
            // Default to full liquid amount if type is set but amount isn't being edited
            if (!options.editLiquidAmount) {
                tiles.liquidAmount[i] = 255;
            }
        }

        if (options.editLiquidAmount) {
            const amount = parseInt(options.liquidAmount);
            if (amount === 0) {
                // Remove liquid entirely
                tiles.liquidType[i] = 0;
                tiles.liquidAmount[i] = 0;
            } else {
                tiles.liquidAmount[i] = amount;
                // If no liquid type set, default to water
                if (!tiles.liquidType[i]) {
                    tiles.liquidType[i] = options.liquidType || 1;
                }
            }
        }
    }
}


// Compares tiles with the origin tile as it was before the edit
function createMatcher(originIdx, layer, options) {
    const tiles = workerState.worldObject.tiles;
    const originBlockId = tiles.blockId[originIdx];
    const originBlockActive = tiles.hasBlock(originIdx);
    const originBlockColor = tiles.blockColor[originIdx];
    const originWallId = tiles.wallId[originIdx];
    const originWallColor = tiles.wallColor[originIdx];
    const originFlags = tiles.flags[originIdx];
    const originLiquidType = tiles.liquidType[originIdx];
    const originLiquidAmount = tiles.liquidAmount[originIdx];

    return (idx) => {
        switch (layer) {
            case LAYERS.TILES:
                if (originBlockActive !== tiles.hasBlock(idx)) return false;
                if (originBlockActive && originBlockId !== tiles.blockId[idx]) return false;
                if (options.editBlockColor && originBlockColor !== tiles.blockColor[idx]) return false;
                return true;

            case LAYERS.TILEPAINT:
                if (originBlockActive !== tiles.hasBlock(idx)) return false;
                if (originBlockActive && originBlockId !== tiles.blockId[idx]) return false;
                if (originBlockColor !== tiles.blockColor[idx]) return false;
                return true;

            case LAYERS.WALLS:
                if (originWallId !== tiles.wallId[idx]) return false;
                if (options.editWallColor && originWallColor !== tiles.wallColor[idx]) return false;
                return true;

            case LAYERS.WALLPAINT:
                if (originWallId !== tiles.wallId[idx]) return false;
                if (originWallColor !== tiles.wallColor[idx]) return false;
                return true;

            case LAYERS.WIRES: {
                const wireMask = TileFlag.WIRE_RED | TileFlag.WIRE_GREEN | TileFlag.WIRE_BLUE | TileFlag.WIRE_YELLOW | TileFlag.ACTUATOR | TileFlag.ACTUATED;
                if ((originFlags & wireMask) !== (tiles.flags[idx] & wireMask)) return false;
                return true;
            }

            case LAYERS.LIQUIDS:
                if (originBlockActive || tiles.hasBlock(idx)) return false;
                const hasLiquidOrigin = originLiquidAmount > 0;
                const hasLiquidCurrent = tiles.liquidAmount[idx] > 0;
                if (hasLiquidOrigin !== hasLiquidCurrent) return false;
                if (hasLiquidOrigin && originLiquidType !== tiles.liquidType[idx]) return false;
                return true;

            default:
                return false;
        }
    };
}

// Calls visit(x, y, i) for every tile connected to the start that looks the same on the edited layer
function floodFill(startX, startY, { layer, radius, selection, options }, visit) {
    const tiles = workerState.worldObject.tiles;
    if (startX < 0 || startY < 0 || startX >= tiles.width || startY >= tiles.height) return;

    const matches = createMatcher(tiles.index(startX, startY), layer, options);
    const seen = new Uint8Array(tiles.count);
    let edge = [], nextEdge = [];

    const reach = (x, y) => {
        if (x < 0 || y < 0 || x >= tiles.width || y >= tiles.height) return;

        const i = tiles.index(x, y);
        if (seen[i]) return;
        seen[i] = 1;

        if (selection && (x < selection.x1 || x > selection.x2 || y < selection.y1 || y > selection.y2)) return;

        // The radius is a circle around the start, no radius means no limit
        if (radius !== undefined && radius !== null && (x - startX) ** 2 + (y - startY) ** 2 > radius * radius) return;

        if (matches(i)) nextEdge.push(i);
    };

    // Grows outwards from the start, so only the edge of the filled area is kept in a list
    reach(startX, startY);
    while (nextEdge.length > 0) {
        [edge, nextEdge] = [nextEdge, []];
        for (const i of edge) {
            const x = Math.floor(i / tiles.height), y = i % tiles.height;
            visit(x, y, i);
            reach(x + 1, y);
            reach(x - 1, y);
            reach(x, y + 1);
            reach(x, y - 1);
        }
    }
}

export default function(data, messageId) {
    const { editType, tileEditArgs, radius, selection, layer, ...options } = data;
    const tiles = workerState.worldObject.tiles;
    const layers = [layer].flat(); // the eraser can send several
    const dirty = new DirtyChunks();
    const erasesBlocks = layers.includes(LAYERS.TILES) && options.editBlockId && options.blockId === "delete";
    const containerTiles = erasesBlocks ? getContainerTiles() : new Set();
    const erased = new Set();

    const editTile = (x, y, i = tiles.index(x, y)) => {
        saveTile(i);
        layers.forEach(layer => applyTileEditOptions(i, layer, options));
        dirty.add(x, y);
        if (containerTiles.has(i)) erased.add(i);
    };

    if (editType == "rectangle") {
        const [[x1, y1], [x2, y2]] = tileEditArgs;
        for (let x = x1; x <= x2; x++)
            for (let y = y1; y <= y2; y++)
                editTile(x, y);
    }
    else if (editType == "floodfill")
        floodFill(...tileEditArgs, { layer, radius, selection, options }, editTile);
    else if (editType == "tileslist")
        tileEditArgs.forEach(([x, y]) => editTile(x, y));

    if (erased.size > 0) removeContainers(erased);
    postPixels(dirty.rects());
    postMessage({ action: "RETURN_DONE", messageId });
}
