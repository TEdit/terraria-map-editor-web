import Main from "../main.js";

import store from "../../state/store.js";
import { stateChange, stateFire } from "../../state/state.js";

import { onBucketClick } from "../tools/bucket.js";
import { onPickerClick } from "../tools/picker.js";

export default function(e) {
    // Update mouse position from the click event
    [Main.mousePosImageX, Main.mousePosImageY, Main.mousePosElementX, Main.mousePosElementY] = Main.extensions.getMousePosImage(e, true);

    store.dispatch(stateFire(["canvas", "events", "click"]));

    // The pencil and eraser draw from mousedown to mouseup
    if (Main.state.toolbar.tool == "bucket")
        onBucketClick(e);
    else if (Main.state.toolbar.tool == "picker")
        onPickerClick(e);
}