import Main from "../main.js";

// Redraws the whole world with the layers that are visible now
export default function({ onProgress } = {}) {
    return Main.workerInterfaces.renderWorld({
        layersVisibility: Main.state.layersVisibility,
        onProgress
    });
}
