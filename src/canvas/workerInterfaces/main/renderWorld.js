import WorkerMessaging from "../WorkerMessaging.js";

// The pixels arrive as PIXELS events, before this resolves
export default function({ layersVisibility, onProgress }) {
    return WorkerMessaging.sendMessage("RENDER_WORLD", { layersVisibility }, { callbacks: { onProgress } });
}
