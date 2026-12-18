import Main from "../main.js";
import { undo, redo, runWorldCommand } from "../extensions/history.js";
import { copySelection, cutSelection, pasteClipboard, clearSelection } from "../workerInterfaces/main/clipboard.js";

const NON_TEXT_INPUTS = ["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"];

// Text fields have their own copy, paste, undo and delete
function isTextField(el) {
    return el?.isContentEditable || el?.tagName === "TEXTAREA" ||
        (el?.tagName === "INPUT" && !NON_TEXT_INPUTS.includes(el.type));
}

function getShortcut(e) {
    if (e.altKey) return null;
    if (e.key === "Delete") return "delete";
    if (!e.ctrlKey && !e.metaKey) return null;

    // Caps lock changes the letter's case
    const key = e.key.toLowerCase();
    // The other combinations with shift belong to the browser
    if (e.shiftKey) return key === "z" ? "redo" : null;

    switch (key) {
        case "c": return "copy";
        case "x": return "cut";
        case "v": return "paste";
        case "z": return "undo";
        case "y": return "redo";
        default: return null;
    }
}

export default function onKeyDown(e) {
    if (!Main.state?.canvas?.running || isTextField(e.target)) return;

    const shortcut = getShortcut(e);
    const selection = Main.state.selection;
    const [anchorX, anchorY] = [Main.mousePosImageX, Main.mousePosImageY];
    let run;

    if (shortcut === "undo") run = undo;
    else if (shortcut === "redo") run = redo;
    else if (shortcut === "paste" && anchorX !== undefined)
        run = () => runWorldCommand(() => pasteClipboard(anchorX, anchorY));
    else if (shortcut === "copy" && selection?.active)
        run = () => runWorldCommand(() => copySelection(selection));
    else if (shortcut === "delete" && selection?.active)
        run = () => runWorldCommand(() => clearSelection(selection));
    else if (shortcut === "cut" && selection?.active)
        run = () => runWorldCommand(() => cutSelection(selection));

    if (!run) return;

    e.preventDefault();
    run().catch(error => console.error(`${shortcut} failed:`, error));
}
