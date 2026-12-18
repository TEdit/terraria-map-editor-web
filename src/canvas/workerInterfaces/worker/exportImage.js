import workerState from "../../workerState.js";
import LAYERS from "../../../utils/dbs/LAYERS.js";
import { renderRect, worldRects } from "../../../utils/rendering/worldRenderer.js";

const ALL_VISIBLE = Object.fromEntries(Object.values(LAYERS).map(layer => [layer, true]));

// PNG of the whole world with every layer, also the ones hidden in the editor
export default async function(messageId) {
    const { header } = workerState.worldObject;
    const canvas = new OffscreenCanvas(header.maxTilesX, header.maxTilesY);
    const ctx = canvas.getContext("2d");

    for (const rect of worldRects(header)) {
        const pixels = new Uint8ClampedArray(renderRect(workerState.worldObject, ALL_VISIBLE, rect));
        ctx.putImageData(new ImageData(pixels, rect.width, rect.height), rect.x, rect.y);
    }

    postMessage({ action: "RETURN_DONE", messageId, image: await canvas.convertToBlob({ type: "image/png" }) });
}
