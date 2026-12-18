import Main from "../main.js";

import { extendStroke, endStroke } from "../tools/stroke.js";
import { onSelectionMouseUp } from "../tools/selection.js";

export default function(e) {
    Main.canvas.classList.remove("cursorGrabbed");

    if (e.button === 0) {
        // The mouse can have moved since the last mousemove
        if (e.target === Main.canvas) {
            [Main.mousePosImageX, Main.mousePosImageY, Main.mousePosElementX, Main.mousePosElementY] = Main.extensions.getMousePosImage(e, true);
            extendStroke();
        }
        endStroke();
    }

    if (Main.state.toolbar.tool == "select")
        onSelectionMouseUp(e);
}