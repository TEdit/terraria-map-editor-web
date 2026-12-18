import Main from "../main.js";

import store from "../../state/store.js";
import { stateChange } from "../../state/state.js";

export default async function(from, to) {
    if (!Main.state.canvas.running)
        return;

    store.dispatch(stateChange([
        [["status", "error"], null],
        [["status", "loading"], true],
        [["status", "description"], "Replacing blocks"]
    ]));

    await Main.workerInterfaces.blockReplace({
        from,
        to,

        onProgress: (percent) => {
            store.dispatch(stateChange(["status", "percent"], percent));
        },
    });

    store.dispatch(stateChange([
        [["status", "description"], "Finished"],
        [["status", "loading"], false]
    ]));
}