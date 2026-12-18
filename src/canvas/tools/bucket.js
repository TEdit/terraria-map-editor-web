import Main from "../main.js";

import store from "../../state/store.js";
import { stateChange } from "../../state/state.js";

const onBucketClick = async () => {
    const { canvas, optionbar, selection } = Main.state;
    if (!canvas.running) return;

    store.dispatch(stateChange(["status", "loading"], true));

    try {
        // Sent together, so no other edit ends up in this undo step
        const fill = Main.workerInterfaces.editTiles({
            ...optionbar.tileEditOptions,
            editType: "floodfill",
            tileEditArgs: [Main.mousePosImageX, Main.mousePosImageY],
            layer: optionbar.layer,
            // An active selection limits the fill instead of the radius
            radius: selection?.active ? undefined : optionbar.radius,
            selection: selection?.active ? selection : null
        });
        await Promise.all([fill, Main.workerInterfaces.finalizeUndo()]);
    } catch (error) {
        console.error("Error in bucket fill:", error);
    } finally {
        store.dispatch(stateChange(["status", "loading"], false));
    }
}

export {
    onBucketClick
}
