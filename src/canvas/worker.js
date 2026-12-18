import workerInterfaces from "./workerInterfaces/worker/index.js";

self.onmessage = async ({ data }) => {
    const messageId = data.messageId;

    try {
        switch(data.action) {

            case "PARSE_WORLD_FILE":
                await workerInterfaces.parseWorldFile(data, messageId);
                break;

            case "RENDER_WORLD":
                await workerInterfaces.renderWorld(data, messageId);
                break;

            case "EXPORT_IMAGE":
                await workerInterfaces.exportImage(messageId);
                break;

            case "SAVE_WORLD_FILE":
                await workerInterfaces.saveWorldFile(data, messageId);
                break;

            case "VERIFY_WORLD_FILE_FORMAT":
                await workerInterfaces.verifyWorldFileFormat(data, messageId);
                break;

            case "EDIT_TILES":
                await workerInterfaces.editTiles(data, messageId);
                break;

            case "GET_TILE_DATA":
                await workerInterfaces.getTileData(data, messageId);
                break;

            case "BLOCK_SWAP":
                await workerInterfaces.blockSwap(data, messageId);
                return;

            case "BLOCK_REPLACE":
                await workerInterfaces.blockReplace(data, messageId);
                return;

            case "COPY_SELECTION":
                await workerInterfaces.copySelection(data, messageId);
                break;

            case "CUT_SELECTION":
                await workerInterfaces.cutSelection(data, messageId);
                break;

            case "PASTE_CLIPBOARD":
                await workerInterfaces.pasteClipboard(data, messageId);
                break;

            case "CLEAR_SELECTION":
                await workerInterfaces.clearSelection(data, messageId);
                break;

            case "FINALIZE_UNDO":
                await workerInterfaces.finalizeUndo(messageId);
                break;

            case "UNDO":
                await workerInterfaces.performUndo(messageId);
                break;

            case "REDO":
                await workerInterfaces.performRedo(messageId);
                break;
        }
    } catch (e) {
        console.error("worker error: ", e);
        postMessage({
            action: "ERROR",
            messageId,
            error: {
                ...e,
                stack: e.stack,
                message: e.message
            }
        });
    }
};
