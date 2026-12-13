// The JulixPlot example plots, opened as a user opens it: read-only, in a real Julia session (paperboatd, podman),
// with the example the paperboat CLI lists. Its folder's packages go into the shared depot through a writable lease
// (/work/deps), and the example's own read-only lease finds them at /work/shared-deps: a package that kept a path
// from its precompile (JulixPlot's fonts, before JulixPlot.jl#10) failed every figure there, and nothing was plotted.
// Skipped without paperboatd, or without the CLI; CI's handoff job runs it (and fails if it skips). The first run
// installs and precompiles JulixPlot: minutes, once.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Examples, scratchFor } from "../server/examples.ts";
import { Folder } from "../server/folder.ts";
import { examples } from "../server/hubs.ts";
import { JuliaSession } from "../server/session.ts";
import { FIGURE, type Run } from "../shared/types.ts";

const onPath = (b: string) =>
  (process.env.PATH ?? "")
    .split(path.delimiter)
    .map((d) => path.join(d, b))
    .find((p) => fs.existsSync(p));
const daemon = process.env.PAPERBOATD ?? onPath("paperboatd");
const cli = process.env.PAPERBOAT_BIN ?? onPath("paperboat");
// paperboatd and podman of a sandbox's own, never the user's: refused outside one (`npm test` runs in one: scripts/sandbox.sh)
if (daemon) execFileSync(new URL("../scripts/sandbox.sh", import.meta.url).pathname, ["--check"], { stdio: "inherit" });
const done = async (r: Run) => {
  while (r.state !== "done" && r.state !== "failed") await new Promise((z) => setTimeout(z, 100));
  return r;
};
/** Every file under `dir` with its size and time: what an example looks like before and after. */
const snapshot = (dir: string) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .map((e) => path.join(e.parentPath, e.name))
    .sort()
    .map((p) => {
      const s = fs.statSync(p);
      return `${path.relative(dir, p)} ${s.isDirectory() ? "dir" : s.size} ${s.mtimeMs}`;
    });

test("the JulixPlot example plots: run whole (F5) and its figure cell, read-only as it opens", {
  skip: (!daemon && "no paperboatd") || (!cli && "no paperboat CLI"),
  timeout: 30 * 60_000,
}, async () => {
  const known = new Examples(examples);
  const ex = (await known.all()).find((e) => e.id === "julix/03-julixplot");
  assert.ok(ex, "the CLI lists julix/03-julixplot");
  const root = fs.realpathSync(ex.path);
  const before = snapshot(root);
  const folder = new Folder(root, { locked: (p) => known.locked(p), scratch: scratchFor });
  assert.equal(folder.readOnly, true);
  const s = new JuliaSession(folder, new Control(), () => {});
  try {
    const code = fs.readFileSync(path.join(root, "main.jl"), "utf8");
    const figures = (r: Run) => r.outputs.filter((o) => o.type === "figure");
    const scene = (r: Run, n: number) => JSON.parse(fs.readFileSync(s.figures.file(r.id, n), "utf8")).scene;

    const whole = await done(s.run("file", "main.jl", code));
    assert.equal(whole.state, "done", JSON.stringify(whole.outputs));
    assert.deepEqual(figures(whole), [{ type: "figure", n: 1, mime: FIGURE }]);
    assert.ok(scene(whole, 1)?.id, "a JulixPlot scene, drawn by the page");

    // the figure cell alone (Ctrl Enter), in the session the whole run left
    const lines = code.split("\n"),
      from = lines.findIndex((l) => l.startsWith("## The figure")),
      to = lines.findIndex((l, i) => i > from && l.startsWith("##"));
    assert.ok(from > 0 && to > from, "main.jl has its figure cell");
    const cell = await done(s.run("cell", "main.jl", lines.slice(from, to).join("\n"), from + 1));
    assert.equal(cell.state, "done", JSON.stringify(cell.outputs));
    assert.deepEqual(figures(cell), [{ type: "figure", n: 1, mime: FIGURE }]);
    assert.ok(scene(cell, 1)?.id);
  } finally {
    s.close();
  }
  assert.deepEqual(snapshot(root), before, "the example is never written");
});
