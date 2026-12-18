import Main from "../main.js";

import { onSelectionMouseDown } from "../tools/selection.js";
import { onPencilDown } from "../tools/pencil.js";
import { onEraserDown } from "../tools/eraser.js";

export default function(e) {
    [Main.mousePosImageX, Main.mousePosImageY, Main.mousePosElementX, Main.mousePosElementY] = Main.extensions.getMousePosImage(e, true);

    if (e.buttons == 4 || (e.buttons == 1 && Main.state.toolbar.tool == "move"))
        Main.canvas.classList.add("cursorGrabbed");
    else if (Main.state.toolbar.tool == "select")
        onSelectionMouseDown(e);
    else if (e.button === 0 && Main.state.toolbar.tool == "pencil")
        onPencilDown();
    else if (e.button === 0 && Main.state.toolbar.tool == "eraser")
        onEraserDown();
}