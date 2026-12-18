import fs from "node:fs";
import { FileReader } from "terraria-world-file";

import workerState from "../../workerState.js";
import LAYERS from "../../../utils/dbs/LAYERS.js";
import parseWorldFile from "./parseWorldFile.js";
import saveWorldFile from "./saveWorldFile.js";
import editTiles from "./editTiles.js";

vi.mock("terraria-world-file/browser", () => ({ fileLoader: async (buffer) => buffer }));

test("saves the worker's chests, which the main thread doesn't have", async () => {
    const messages = [];
    vi.stubGlobal("postMessage", (message) => messages.push(message));
    const bytes = fs.readFileSync("terraria-world-file-ts/test/WorldFiles/v1.4.5.5.wld");
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);

    await parseWorldFile({ worldFile: buffer }, 1);
    const { worldObject } = messages.at(-1);
    expect(worldObject.chests).toBeUndefined();

    const save = async () => {
        await saveWorldFile({ worldObject: structuredClone(worldObject) }, 1);
        return messages.at(-1).newWorldFile;
    };
    expect(Buffer.compare(Buffer.from(await save()), bytes)).toBe(0);

    const { position } = workerState.worldObject.chests.chests[0];
    const count = workerState.worldObject.chests.chests.length;
    editTiles({ editType: "tileslist", tileEditArgs: [[position.x, position.y]], layer: LAYERS.TILES, editBlockId: true, blockId: "delete" }, 1);
    const saved = (await new FileReader().loadBuffer(await save())).parse();
    expect(saved.chests.chests).toHaveLength(count - 1);
    vi.unstubAllGlobals();
});
