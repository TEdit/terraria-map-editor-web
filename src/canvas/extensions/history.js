import Main from "../main.js";
import { endStroke } from "../tools/stroke.js";

// A stroke still being drawn ends first, as its own undo step
export function runWorldCommand(command) {
    endStroke();
    return command();
}

export const undo = () => runWorldCommand(Main.workerInterfaces.performUndo);
export const redo = () => runWorldCommand(Main.workerInterfaces.performRedo);
