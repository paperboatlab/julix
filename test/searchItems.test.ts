// client/state/search.ts without a browser (bundled with the kit, whose example words and file kinds it uses): what
// Ctrl K lists, in which group, and what choosing each does; what it starts with.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Command, Example } from "@paperboatlab/ui";
import { bundled } from "./bundle.ts";

type SearchModule = typeof import("../client/state/search.ts");
const { exampleFooter, firstSteps, pickedFiles, searchItems } = await bundled<SearchModule>("client/state/search.ts");
const { EXAMPLES_TO_INSTALL, EXAMPLES_TO_INSTALL_LABEL } = await bundled<typeof import("@paperboatlab/ui")>(
  "node_modules/@paperboatlab/ui/src/index.ts",
);

test("files, variables, figures and commands, each in its group; choosing one does its step", () => {
  const did: string[] = [];
  const commands: Command[] = [
    { id: "file.save", label: "Save", menu: "file", group: "save", shortcut: "Ctrl S", run: () => did.push("save") },
    { id: "x.quiet", label: "Hidden", menu: "file", group: "save", quiet: true, run: () => {} },
    { id: "view.dark", label: "Dark", menu: "view", group: "theme", on: ["file"], run: () => {} },
    { id: "view.files", label: "Files", menu: "view", group: "panels", checked: true, run: () => {} },
    {
      id: "help.docs",
      label: "Docs",
      menu: "help",
      group: "docs",
      enabled: () => false,
      why: "offline",
      run: () => {},
    },
    { id: "example:x", label: "Plots", menu: "file", group: EXAMPLES_TO_INSTALL, run: () => {} },
  ];
  const items = searchItems({
    files: ["a.jl", "sub/data.csv"],
    variables: [{ name: "x", type: "Int64", summary: "1" }],
    figures: [{ run: "r1", n: 2, mime: "image/svg+xml", source: "sub/a.jl", kind: "file", time: "" }],
    commands,
    open: (p) => did.push(`open ${p}`),
    showVariables: () => did.push("vars"),
    showFigure: (f) => did.push(`fig ${f.run} ${f.n}`),
  });
  const by = Object.fromEntries(items.map((i) => [i.id, i]));
  assert.deepEqual(
    items.map((i) => i.id),
    ["f:a.jl", "f:sub/data.csv", "v:x", "g:r1:2", "file.save", "view.dark", "view.files", "help.docs", "example:x"],
    "the quiet command isn't listed",
  );
  assert.equal(by["f:a.jl"].icon, "file-code");
  assert.equal(by["f:sub/data.csv"].icon, "file");
  assert.equal(by["f:sub/data.csv"].detail, "sub");
  assert.equal(by["v:x"].detail, "Int64 · 1");
  assert.equal(by["g:r1:2"].label, "Figure 2");
  assert.equal(by["view.dark"].label, "Theme: Dark");
  assert.equal(by["view.files"].label, "Hide Files");
  assert.deepEqual([by["help.docs"].group, by["help.docs"].disabled, by["help.docs"].why], ["Help", true, "offline"]);
  assert.equal(by["example:x"].group, EXAMPLES_TO_INSTALL_LABEL);
  assert.deepEqual([by["file.save"].menu, by["help.docs"].menu], ["File", "Help"]);
  assert.deepEqual([by["view.dark"].on, by["file.save"].on], [["file"], undefined]);
  assert.deepEqual([by["file.save"].group, by["file.save"].shortcut], ["Commands", "Ctrl S"]);
  for (const id of ["f:sub/data.csv", "v:x", "g:r1:2", "file.save"]) by[id].run();
  assert.deepEqual(did, ["open sub/data.csv", "vars", "fig r1 2", "save"]);
});

test("what Ctrl K starts with: the ways to begin that can run now", () => {
  const item = (id: string, disabled = false) => ({ id, label: id, group: "Commands", disabled, run: () => {} });
  const all = ["help.docs", "view.board", "file.new", "file.openFolder", "kernel.cell"].map((id) => item(id));
  assert.deepEqual(firstSteps([...all, item("kernel.run", true)]), [
    "file.new",
    "view.board",
    "file.openFolder",
    "help.docs",
  ]);
  assert.equal(firstSteps([...all, item("kernel.run")])[0], "kernel.run");
});

test("Ctrl K's footer: what Enter does for an example of a package you don't have, and nothing else", () => {
  const ex = { id: "pkg/plots", name: "Plots", source: "index", package: "Plots", version: "1.0" } as Example;
  const sel = { id: "example:pkg/plots", label: "Plots", group: EXAMPLES_TO_INSTALL_LABEL, run: () => {} };
  assert.ok(exampleFooter([ex], sel));
  assert.equal(exampleFooter([ex], { ...sel, group: "Commands" }), undefined);
  assert.equal(exampleFooter([{ ...ex, source: "local" } as Example], sel), undefined);
  assert.equal(exampleFooter([ex], undefined), undefined);
});

test("the files chosen in Files are named for the first heading: one by its name, more by how many", () => {
  assert.equal(pickedFiles([]), undefined);
  assert.deepEqual(pickedFiles(["runs/fit.jl"]), { kind: "file", name: "fit.jl" });
  assert.deepEqual(pickedFiles(["runs/fit.jl", "a.jl"]), { kind: "file", name: "2 files" });
});
