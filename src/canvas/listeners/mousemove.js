import Main from "../main.js";

import { onMoveDrag, onMoveDragTouch } from "../tools/move.js";
import { extendStroke, endStroke } from "../tools/stroke.js";
import { onSelectionMouseMove } from "../tools/selection.js";

export default function(e) {
    [Main.mousePosImageX, Main.mousePosImageY, Main.mousePosElementX, Main.mousePosElementY] = Main.extensions.getMousePosImage(e, true);

    if ((e.buttons == 4 || e.touches) || (Main.state.toolbar.tool == "move" && e.buttons == 1))
        onMoveDrag(e);
    else if (Main.state.toolbar.tool == "select")
        onSelectionMouseMove(e);
    else if (e.buttons & 1)
        extendStroke();
    else
        endStroke(); // in case the mouseup was missed
}