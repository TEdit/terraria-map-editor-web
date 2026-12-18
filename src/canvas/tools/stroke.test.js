const Main = vi.hoisted(() => ({}));
vi.mock("../main.js", () => ({ default: Main }));

import { beginStroke, extendStroke, endStroke, getBrushTiles } from "./stroke.js";
import { onPencilDown } from "./pencil.js";
import { onEraserDown } from "./eraser.js";
import onKeyDown from "../listeners/keyboard.js";
import WorkerMessaging from "../workerInterfaces/WorkerMessaging.js";
import onMouseMove from "../listeners/mousemove.js";
import onMouseUp from "../listeners/mouseup.js";

let sent, answer;

beforeEach(() => {
    sent = [];
    answer = [];
    const request = (name) => (data) => {
        sent.push([name, data]);
        return new Promise(resolve => answer.push(() => resolve({})));
    };
    Object.assign(Main, {
        canvas: document.createElement("canvas"),
        workerInterfaces: {
            editTiles: request("edit"), finalizeUndo: request("finalize"),
            performUndo: request("undo"), performRedo: request("redo")
        },
        extensions: { getMousePosImage: () => [30, 5, 0, 0] },
        state: {
            canvas: { running: true, worldObject: { header: { maxTilesX: 100, maxTilesY: 100 } } },
            optionbar: { size: [1, 1], layer: 3, brushShape: "square" },
            selection: { active: false },
            toolbar: { tool: "pencil" }
        }
    });
});

afterEach(() => endStroke());

const moveTo = (x, y) => { Main.mousePosImageX = x; Main.mousePosImageY = y; };
const names = () => sent.map(([name]) => name);
const drawn = () => sent.filter(([name]) => name === "edit").flatMap(([, { tileEditArgs }]) => tileEditArgs.map(String));

test("a fast stroke sends every tile before it is finalized, while the worker is still busy", () => {
    moveTo(0, 5);
    beginStroke({ blockId: 1 });
    moveTo(10, 5);
    extendStroke();
    moveTo(20, 5);
    extendStroke();
    endStroke();

    expect(new Set(drawn()).size).toBe(21);
    expect(drawn()).toHaveLength(21);
    expect(names().at(-1)).toBe("finalize");
    expect(names().filter(name => name === "finalize")).toHaveLength(1);
});

test("collects tiles while the worker is busy and sends them when it answers", async () => {
    moveTo(0, 5);
    beginStroke({});
    for (let x = 1; x <= 5; x++) {
        moveTo(x, 5);
        extendStroke();
    }
    expect(names()).toEqual(["edit"]);

    answer[0]();
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1][1].tileEditArgs).toHaveLength(5);
});

test("the options and layer stay those of the start of the stroke", async () => {
    moveTo(0, 5);
    Main.state.optionbar.tileEditOptions = { blockId: 1 };
    onPencilDown();
    Main.state.optionbar.layer = 1;
    moveTo(1, 5);
    extendStroke();
    endStroke();
    expect(sent[1][1]).toMatchObject({ blockId: 1, layer: 3, editType: "tileslist" });
});

test("stays inside the world and the selection", () => {
    Main.state.optionbar.size = [5, 5];
    moveTo(0, 0);
    beginStroke({});
    expect(drawn()).toHaveLength(9);

    Main.state.selection = { active: true, x1: 50, y1: 50, x2: 50, y2: 99 };
    moveTo(50, 50);
    beginStroke({});
    expect(drawn()).toHaveLength(9 + 3);
});

test("moving without a stroke draws nothing", () => {
    moveTo(5, 5);
    extendStroke();
    expect(sent).toEqual([]);
});

test("only the eraser turns All into every layer", () => {
    Main.state.optionbar.layer = 100;
    moveTo(0, 5);
    onEraserDown();
    onPencilDown();
    const layers = sent.filter(([name]) => name === "edit").map(([, { layer }]) => layer);
    expect(layers).toEqual([[3, 1, 5, 6], 100]);
});

test("hovering after a missed mouseup ends the stroke without drawing", () => {
    moveTo(0, 5);
    beginStroke({}, 3);
    onMouseMove({ buttons: 0 });
    expect(drawn()).toEqual(["0,5"]);
    expect(names()).toEqual(["edit", "finalize"]);
});

test("a stroke reaches the release position, unless that is outside the canvas", () => {
    moveTo(25, 5);
    beginStroke({}, 3);
    onMouseUp({ button: 0, target: document.body });
    expect(drawn()).toEqual(["25,5"]);

    sent.length = 0;
    beginStroke({}, 3);
    onMouseUp({ button: 0, target: Main.canvas });
    expect(drawn()).toEqual(["25,5", "26,5", "27,5", "28,5", "29,5", "30,5"]);
    expect(names().at(-1)).toBe("finalize");
});

test("brush shapes", () => {
    expect(getBrushTiles({ x: 10, y: 10 }, [3, 5], "square")).toHaveLength(15);
    expect(getBrushTiles({ x: 10, y: 10 }, 3, "square")).toHaveLength(9);
    expect(new Set(getBrushTiles({ x: 10, y: 10 }, [7, 7], "circle").map(String)).size).toBeLessThan(49);
});

describe("shortcuts", () => {
    test("cut is one worker command", () => {
        Main.state.selection = { active: true, x1: 0, y1: 0, x2: 1, y2: 1 };
        const post = vi.spyOn(WorkerMessaging, "sendMessage").mockResolvedValue({});
        press("x");
        expect(post.mock.calls).toEqual([["CUT_SELECTION", { x1: 0, y1: 0, x2: 1, y2: 1 }]]);
        post.mockRestore();
    });

    const press = (key, options = {}, target = document.body) => {
        const event = new KeyboardEvent("keydown", { key, ctrlKey: true, cancelable: true, ...options });
        Object.defineProperty(event, "target", { value: target });
        onKeyDown(event);
        return event.defaultPrevented;
    };

    test("leaves the browser its shortcuts with shift", () => {
        Main.state.selection = { active: true, x1: 0, y1: 0, x2: 1, y2: 1 };
        const post = vi.spyOn(WorkerMessaging, "sendMessage").mockResolvedValue({});
        for (const key of ["C", "X", "V"]) expect(press(key, { shiftKey: true })).toBe(false);
        expect(post).not.toHaveBeenCalled();
        post.mockRestore();
    });

    test("undo and redo, with shift or caps lock too", () => {
        press("z");
        press("Z", { shiftKey: true });
        press("y");
        press("Z");
        expect(names()).toEqual(["undo", "redo", "redo", "undo"]);
    });

    test("undo during a stroke ends the stroke first", () => {
        moveTo(0, 5);
        beginStroke({});
        press("z");
        expect(names()).toEqual(["edit", "finalize", "undo"]);
    });

    test("typing in a text field doesn't touch the world", () => {
        const input = document.createElement("input");
        expect(press("z", {}, input)).toBe(false);
        expect(press("Delete", { ctrlKey: false }, input)).toBe(false);
        expect(sent).toEqual([]);

        input.type = "checkbox";
        press("z", {}, input);
        expect(names()).toEqual(["undo"]);
    });
});
