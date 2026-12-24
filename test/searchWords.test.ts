// The words Julix's commands are found by (client/searchWords.ts): what people typed for 16 things to do, before they
// had seen Julix's names, and the row each must find among the first three, 85 times of 100. A word nobody finds goes
// in here together with its fix.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Command } from "@paperboatlab/ui";
import { bundled } from "./bundle.ts";

const { indexRows, searchRows } = await bundled<typeof import("@paperboatlab/ui")>(
  "node_modules/@paperboatlab/ui/src/index.ts",
);
const { julixCommands } = await bundled<typeof import("../client/commands.ts")>("client/commands.ts");
const { searchItems } = await bundled<typeof import("../client/state/search.ts")>("client/state/search.ts");
const { COMMAND_WORDS } = await bundled<typeof import("../client/searchWords.ts")>("client/searchWords.ts");

const none = () => {};
// a folder with fit.jl open; Files, the REPL and the Workspace hidden, as in a new window
const commands: Command[] = julixCommands({
  ...{ ws: { kind: "folder", root: "/lab", name: "lab" }, readOnly: false, current: "fit.jl", preview: null },
  ...{ doc: true, notText: false, hubs: true, recent: [], editor: { keymap: "standard" }, setEditor: none },
  undo: { files: false, undo: "Undo", redo: "Redo", canUndo: true, canRedo: false },
  ...{ shown: () => false, focus: { on: false, onToggle: none }, board: { on: false, onToggle: none } },
  ...{ figure: { shown: true, onClear: none }, theme: "system", running: true, debugging: false, chosen: 0 },
  ...{ examples: [], on: new Proxy({}, { get: () => none }) },
} as unknown as Parameters<typeof julixCommands>[0]);
const rows = searchItems({
  ...{ files: [], variables: [], figures: [], commands },
  ...{ open: none, showVariables: none, showFigure: none },
});
const index = indexRows(rows.map((r) => ({ ...r, name: r.label, can: !r.disabled })));
const found = (q: string) => searchRows(index, q).map((f) => f.row.name);

const TYPED: [want: string, ...typed: string[]][] = [
  ["Run fit.jl", "run", "run file", "execute script", "run scirpt", "execute", "run script"],
  ["Run cell", "run cell", "run selection", "run section", "execute this part", "run block", "run line"],
  ["Julia packages…", "add package", "install dataframes", "pkg add", "libraries", "install", "library"],
  ["Debug fit.jl", "breakpoint", "debug", "pause at line", "inspect variables", "debugger", "step", "debuging"],
  ["Interrupt", "stop", "interrupt", "ctrl c", "kill script", "kill", "abort", "cancel run"],
  ["Show REPL", "repl", "console", "command window", "julia terminal", "command line", "prompt", "terminal"],
  ["Show Workspace", "workspace", "variables", "variable explorer", "show values", "vars", "environment"],
  ["Show Figure", "show plot", "figure", "plot pane", "graphs window", "plot", "graph", "figures"],
  ["Board", "subplot", "plot grid", "side by side", "multiple plots", "layout"],
  ["Clear figure", "clear plot", "clf", "clear figure", "reset graph", "close plots"],
  ["Undo", "undo", "go back", "revert change", "ctrl z"],
  ["Focus mode", "full screen", "focus mode", "zen mode", "hide panels"],
  ["Find and replace…", "find replace", "replace all", "rename word", "search and repalce"],
  ["Settings…", "settings", "preferences", "options", "config"],
  ["Keyboard shortcuts", "shortcuts", "keyboard shortcuts", "hotkeys", "keybindings"],
  ["Theme: Dark", "dark mode", "theme", "night mode", "colors"],
];

test("what people typed finds its row among the first three, 85 times of 100", () => {
  const missed = TYPED.flatMap(([want, ...typed]) => {
    assert.ok(
      rows.some((r) => r.label === want),
      `no row is called ${want}`,
    );
    return typed.filter((q) => !found(q).slice(0, 3).includes(want));
  });
  const all = TYPED.reduce((n, [, ...typed]) => n + typed.length, 0);
  assert.ok(missed.length <= all * 0.15, `${missed.length} of ${all} not found: ${missed.join(", ")}`);
});

test("a name typed whole is the first row", () => {
  // "Show files" (goes to the tree) and "Show Files" (the panel) differ in one capital
  for (const r of rows) assert.equal(found(r.label)[0].toLowerCase(), r.label.toLowerCase());
});

test("every command says what it does in one sentence and has other words", () => {
  for (const [id, { description, alias }] of Object.entries(COMMAND_WORDS)) {
    assert.ok(description.length <= 80, `${id}: ${description.length} letters`);
    assert.ok(alias.length >= 4 && alias.length <= 8 && alias.every((a) => a.length <= 24), id);
  }
  // the kit has the words of File, Focus mode, Editor keys, Show files, Switch app… and Keep open
  const kits = /^(file\.|editor\.keys\.|hub\.|view\.focus$|tab\.keep$)/;
  assert.deepEqual(
    commands.filter((c) => !c.quiet && !kits.test(c.id) && !(c.description && c.alias)).map((c) => c.id),
    [],
  );
});
