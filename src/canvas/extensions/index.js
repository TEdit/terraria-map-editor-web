import loadMap from "./loadMap.js";
import closeMap from "./closeMap.js";
import { getMousePosElement, getMousePosImage } from "./getMousePos.js";
import saveWorldFile from "./saveWorldFile.js";
import { undo, redo } from "./history.js";
import blockSwap from "./blockSwap.js";
import blockReplace from "./blockReplace.js";
import renderWorld from "./renderWorld.js";
import zoom from "./zoom.js";

export default {
    loadMap,
    closeMap,
    getMousePosElement,
    getMousePosImage,
    saveWorldFile,
    undo,
    redo,
    renderWorld,
    blockSwap,
    blockReplace,
    zoom
}