import workerState from "../../workerState.js";
import { worldRects } from "../../../utils/rendering/worldRenderer.js";
import { postPixels } from "./pixels.js";

export default function({ layersVisibility }, messageId) {
    if (!workerState.worldObject)
        throw new Error("worker error: render: no world loaded");

    workerState.layersVisibility = layersVisibility;

    let lastPercent = 0;
    postPixels(worldRects(workerState.worldObject.header), (done) => {
        const percent = Math.floor(done * 100);
        if (percent > lastPercent) {
            lastPercent = percent;
            postMessage({ action: "RETURN_PROGRESS", messageId, percent });
        }
    });

    postMessage({ action: "RETURN_DONE", messageId });
}
