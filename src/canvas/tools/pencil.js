import Main from "../main.js";

import { beginStroke } from "./stroke.js";

const onPencilDown = () => {
    const { tileEditOptions, layer } = Main.state.optionbar;
    beginStroke(tileEditOptions, layer);
}

export {
    onPencilDown
}
