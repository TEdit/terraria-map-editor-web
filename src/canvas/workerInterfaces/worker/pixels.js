import workerState from "../../workerState.js";
import { renderRect } from "../../../utils/rendering/worldRenderer.js";

// Renders rectangles of the world and hands their pixels to the main thread without copying
export function postPixels(rects, onRect) {
    rects.forEach((rect, i) => {
        const pixels = renderRect(workerState.worldObject, workerState.layersVisibility, rect);
        postMessage({ action: "PIXELS", ...rect, pixels }, [pixels]);
        onRect?.((i + 1) / rects.length);
    });
}
