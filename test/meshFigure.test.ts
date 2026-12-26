// A mesh file opened in Files is the figure of itself: one line of Julia in the folder's session, whose figure shows.
// Julix's server and page on a made folder, with a stand-in for Julia (test/daemon.ts) that answers the line with a
// JulixPlot figure. The browser test needs the built page and a Chrome, as previewTabs.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { isMesh, meshLine } from "../shared/meshes.ts";
import { FIGURE, type Run } from "../shared/types.ts";
import { skip, startApp } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { type ServerOptions, type Started, startServer } from "./server.ts";

const SCENE = fs.readFileSync(new URL("fixtures/scenes/surface.json", import.meta.url), "utf8");
const TRIANGLE = "v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n";

/** A folder with two meshes and a script, and what Julia was told to run there. */
async function folder() {
  const tmp = tempDir("jx-mesh-"),
    dir = path.join(tmp, "ws"),
    bin = path.join(tmp, "paperboat"),
    ran: { code: string; cell: string }[] = [];
  fs.mkdirSync(path.join(dir, "meshes"), { recursive: true });
  // listed, so that no start adds it to the project
  fs.writeFileSync(path.join(dir, "Project.toml"), '[deps]\nJulixPlot = "a0581f93-fa5f-40d4-84b8-c56ea884187e"\n');
  fs.writeFileSync(path.join(dir, "main.jl"), "x = 1\n");
  for (const name of ["arm.obj", "Base $1.STL"]) fs.writeFileSync(path.join(dir, "meshes", name), TRIANGLE);
  quietCli(bin);
  const d = await daemon(tmp);
  const hold = { until: Promise.resolve() };
  // what the session answers when asked whether its JulixPlot is too old: its version then
  const plot: { old?: string } = {};
  d.on.print = (_, cell) => (cell === "julix: JulixPlot's version" ? plot.old : undefined);
  d.on.eval = (code, cell) => {
    if (!code.includes("JulixPlot.mesh(")) return;
    ran.push({ code, cell });
    return hold.until.then(() => ({ "text/plain": "FigureAxisPlot()", [FIGURE]: SCENE }));
  };
  const options: ServerOptions = { tmp, bin, daemon: d.sock };
  return { dir, ran, hold, plot, options, close: d.close };
}

const ended = async (app: Started, id: string) => {
  for (const end = Date.now() + 15_000; Date.now() < end; await new Promise((r) => setTimeout(r, 20))) {
    const run = ((await app.call("GET", "/api/runs")).json as Run[]).find((r) => r.id === id);
    if (run?.state === "done" || run?.state === "failed") return run;
  }
  assert.fail("the run didn't end");
};

test("which files are meshes, and the line that shows one", () => {
  assert.deepEqual(["a/arm.stl", "ARM.OBJ", "x.ply", "x.glb", "stl", "x.stl.jl"].map(isMesh), [
    true,
    true,
    true,
    false, // MeshIO has no reader for it
    false,
    false,
  ]);
  assert.equal(meshLine("meshes/arm.stl"), 'import JulixPlot; JulixPlot.mesh(JulixPlot.load("./arm.stl"))');
  assert.match(meshLine('a/$1 "b".stl'), /load\("\.\/\\\$1 \\"b\\"\.stl"\)/);
});

test("a mesh is drawn once: again when the file changed, not while its run is on the way", async () => {
  const f = await folder();
  const app = await startServer(f.dir, f.options);
  try {
    const mesh = (p: string) => app.call("POST", "/api/mesh", { path: p });
    let go = () => {};
    f.hold.until = new Promise((r) => (go = r));
    const { run } = (await mesh("meshes/arm.obj")).json;
    assert.deepEqual([run.kind, run.source, run.code], ["console", "meshes/arm.obj", meshLine("arm.obj")]);
    assert.equal((await mesh("meshes/arm.obj")).json.run.id, run.id); // a double click
    go();
    assert.equal((await ended(app, run.id)).state, "done");
    assert.equal(f.ran.length, 1);
    assert.deepEqual((await mesh("meshes/arm.obj")).json, { figure: { run: run.id, n: 1 } });
    const listed = (await app.call("GET", "/api/figures")).json;
    assert.deepEqual([listed[0].source, listed[0].mime], ["meshes/arm.obj", FIGURE]);

    // another file put in its place, with an older time of its own
    fs.writeFileSync(path.join(f.dir, "meshes/new.obj"), TRIANGLE.replace("v 1", "v 2"));
    fs.utimesSync(path.join(f.dir, "meshes/new.obj"), 1e9, 1e9);
    fs.renameSync(path.join(f.dir, "meshes/new.obj"), path.join(f.dir, "meshes/arm.obj"));
    const again = (await mesh("meshes/arm.obj")).json;
    assert.notEqual(again.run?.id, run.id);
    await ended(app, again.run.id);
    assert.equal(f.ran.length, 2);

    assert.equal((await mesh("meshes/gone.stl")).status, 404);
    assert.equal((await mesh("main.jl")).status, 400);
    assert.ok((await mesh("../arm.stl")).status >= 400);
    assert.equal(f.ran.length, 2);
  } finally {
    await app.close();
    f.close();
  }
});

test("a folder whose JulixPlot can't read a mesh is told so in place of the line's error", async () => {
  const f = await folder();
  const app = await startServer(f.dir, f.options);
  try {
    const mesh = async () => (await app.call("POST", "/api/mesh", { path: "meshes/arm.obj" })).json.run.id as string;
    f.plot.old = "0.2.1";
    const run = await ended(app, await mesh());
    assert.deepEqual(
      [run.state, run.code, run.outputs],
      [
        "failed",
        meshLine("arm.obj"),
        [
          {
            type: "error",
            error: { type: "julix", message: "This folder uses JulixPlot 0.2.1. A 3D model needs 0.2.5 or newer." },
          },
        ],
      ],
    );
    assert.equal(f.ran.length, 0); // the line wasn't run
    assert.equal(run.runtime?.version, "1.11.9"); // the Workspace is headed by it, as after any run

    // updated: the next click draws it
    f.plot.old = undefined;
    assert.equal((await ended(app, await mesh())).state, "done");
    assert.equal(f.ran.length, 1);
  } finally {
    await app.close();
    f.close();
  }
});

test("a click on a mesh in Files shows its figure; where Julia waits for a first run it is asked first", {
  skip,
  timeout: 90_000,
}, async () => {
  const f = await folder();
  const app = await startApp(f.dir, { ...f.options, eager: true }); // a folder never started here: Julia waits
  try {
    const page = await app.page();
    const row = (n: string) => page.getByRole("treeitem", { name: n });
    await row("main.jl").click();
    await page.locator(".cm-content", { hasText: "x = 1" }).waitFor();
    await row("meshes").click();
    await row("arm.obj").click();
    const ask = page.getByRole("dialog", { name: "Start Julia to show arm.obj?" });
    await ask.waitFor();
    assert.equal(f.ran.length, 0);
    await ask.getByRole("button", { name: "Start Julia" }).click();

    const pane = page.locator(".figp");
    const named = (n: string) => pane.locator("small", { hasText: n });
    await named("arm.obj").waitFor();
    await pane.locator("canvas").first().waitFor();
    // the console has the line, to copy into a script; the script stays the open tab, and no tab is the mesh's
    await page.locator(".crun", { hasText: meshLine("arm.obj") }).waitFor();
    assert.deepEqual(await page.getByRole("tablist", { name: "Open scripts" }).getByRole("tab").allTextContents(), [
      "main.jl",
    ]);

    // Julia is up: no question; back to the first, its figure is there and nothing runs
    await row("Base $1.STL").click();
    await named("Base $1.STL").waitFor();
    await row("arm.obj").dblclick();
    await named("arm.obj").waitFor();
    assert.deepEqual(
      f.ran.map((r) => r.cell),
      ["meshes/arm.obj", "meshes/Base $1.STL"],
    );
  } finally {
    await app.close();
    f.close();
  }
});
