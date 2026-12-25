// A folder made a hub: what Julix kept in `.julix/` before moves over (server/intoHub.ts), the Boards first of all.
// Real folders, with Julix's own server on them.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { Folder } from "../server/folder.ts";
import { mountShared } from "../server/gateway.ts";
import { bringIntoHub } from "../server/intoHub.ts";
import { tempDir } from "./helpers.ts";
import { BOARD, files, HUB, julixOn, list, names, put, under } from "./hubFiles.ts";

const skip = process.platform === "win32";
const RUN = "20261201-100000-001";
/** What a pinned figure card keeps. */
const PIN = {
  kind: "figure",
  run: RUN,
  n: 1,
  source: "swingup.jl",
  time: "2026-12-01T10:00:00Z",
  mime: "image/png",
  picture: "iVBOR",
};

test("a folder made a hub brings its Boards, pinned cards, kept figures, trash and recovery copies, once", {
  skip,
}, async () => {
  const lab = path.join(tempDir("julix-intohub-"), "lab");
  put(lab, "swingup.jl", "x = 1\n");
  put(lab, "gone.jl", "y = 2\n");
  // a plain folder first: two Boards, one card pinned and a file in the trash, as Julix writes them
  await julixOn(lab, async ({ call }) => {
    for (const [file, name] of [
      ["damping", "Damping"],
      ["swing-up", "Swing up"],
    ])
      assert.equal((await call("PUT", `/api/boards/${file}`, { board: { name, cards: [] }, rev: null })).status, 200);
    assert.equal((await call("PUT", "/api/boards/damping/pins/c1", { pin: PIN })).status, 200);
    assert.equal((await call("POST", "/api/trash", { path: "gone.jl" })).status, 200);
  });
  const run = { id: RUN, source: "swingup.jl", kind: "file", started: "2026-12-01T10:00:00Z" };
  put(lab, `.julix/figures/${RUN}/run.json`, JSON.stringify(run));
  put(lab, `.julix/figures/${RUN}/1.svg`, "<svg/>");
  put(lab, ".julix/recovery/ab/cd.jl", "x = 3\n");
  put(lab, `.julix/figures-undo/t1/${RUN}/2.svg`, "<svg/>");
  const before = files(path.join(lab, ".julix"));
  put(lab, ".paperboat/hub.toml", HUB); // Malachite's Make it a hub

  await julixOn(lab, async ({ call }) => {
    assert.equal((await call("GET", "/api/workspace")).json.workspace.kind, "hub");
    assert.deepEqual(names(await list(call)), ["damping", "swing-up"]);
    assert.deepEqual((await call("GET", "/api/boards/damping/pins/c1")).json, PIN);
    const figures = (await call("GET", "/api/figures")).json;
    assert.deepEqual(
      figures.map((f: { run: string; n: number }) => [f.run, f.n]),
      [[RUN, 1]],
    );
    // every file but the session's own, byte for byte, the trash's in the hub's trash
    const after = {
      ...files(path.join(lab, ".paperboat", "julix")),
      ...Object.fromEntries(
        Object.entries(files(path.join(lab, ".paperboat", "trash"))).map(([f, t]) => [`trash/${f}`, t]),
      ),
    };
    const { [`figures-undo/t1/${RUN}/2.svg`]: undo, ...moved } = before;
    assert.deepEqual(after, moved);
    assert.deepEqual(files(path.join(lab, ".julix")), { [`figures-undo/t1/${RUN}/2.svg`]: undo });
    const [gone] = (await call("GET", "/api/trash")).json.list;
    assert.equal(gone.path, "gone.jl");
    assert.equal((await call("POST", "/api/trash/restore", { id: gone.id })).status, 200);
    assert.equal(fs.readFileSync(path.join(lab, "gone.jl"), "utf8"), "y = 2\n");
  });
  const first = files(lab);
  await julixOn(lab, async ({ call }) => {
    assert.deepEqual(names(await list(call)), ["damping", "swing-up"]);
  });
  assert.deepEqual(files(lab), first, "a second open changes nothing");
});

test("nothing is written over: a Board whose name, or pinned copy, the hub already has stays where it is, whole", {
  skip,
}, async () => {
  const lab = path.join(tempDir("julix-intohub-"), "lab");
  put(lab, ".paperboat/hub.toml", HUB);
  put(lab, ".paperboat/julix/boards/damping.toml", 'name = "Damping"\ncolumns = 3\n');
  put(lab, ".julix/boards/damping.toml", BOARD);
  put(lab, ".julix/boards/damping/c1.json", '{"old":1}\n');
  put(lab, ".paperboat/julix/boards/gains/c1.json", '{"hub":1}\n');
  put(lab, ".julix/boards/gains.toml", BOARD);
  put(lab, ".julix/boards/gains/c1.json", '{"old":1}\n');
  put(lab, ".julix/boards/other.toml", BOARD);
  const hub = under(lab, ".paperboat"),
    old = under(lab, ".julix");
  await julixOn(lab, async ({ call }) => {
    assert.deepEqual(names(await list(call)), ["damping", "other"]);
  });
  assert.deepEqual(under(lab, ".paperboat"), { ...hub, ".paperboat/julix/boards/other.toml": BOARD });
  const { ".julix/boards/other.toml": _, ...stayed } = old;
  assert.deepEqual(under(lab, ".julix"), stayed);
});

test("a move cut off half way is finished at the next open", { skip }, () => {
  const lab = path.join(tempDir("julix-intohub-"), "lab");
  put(lab, ".paperboat/hub.toml", HUB);
  // cut off before the Board's own file, and after all of it was in the hub
  put(lab, ".julix/boards/early.toml", BOARD);
  put(lab, ".julix/boards/early/c1.json", "{}\n");
  put(lab, ".paperboat/julix/boards/early/c1.json", "{}\n");
  put(lab, ".julix/boards/late.toml", BOARD);
  put(lab, ".paperboat/julix/boards/late.toml", BOARD);
  bringIntoHub(new Folder(lab, { hub: true }));
  assert.deepEqual(files(path.join(lab, ".julix")), {});
  assert.deepEqual(files(path.join(lab, ".paperboat", "julix", "boards")), {
    "early.toml": BOARD,
    "early/c1.json": "{}\n",
    "late.toml": BOARD,
  });
});

test("nothing moves in a folder that is read only or an example, nor through a link", { skip }, () => {
  const tmp = tempDir("julix-intohub-");
  const lab = path.join(tmp, "lab");
  put(lab, ".paperboat/hub.toml", HUB);
  put(lab, ".julix/boards/old.toml", BOARD);
  const before = files(lab);
  bringIntoHub(new Folder(lab, { hub: true, locked: () => true }));
  assert.deepEqual(files(lab), before, "an example");
  if (process.getuid?.() !== 0) {
    fs.chmodSync(lab, 0o555);
    try {
      bringIntoHub(new Folder(lab, { hub: true }));
    } finally {
      fs.chmodSync(lab, 0o755);
    }
    assert.deepEqual(files(lab), before, "a folder that is read only");
  }
  // `.julix` a link to another folder's: what is there is not this hub's to move
  const linked = path.join(tmp, "linked");
  put(linked, ".paperboat/hub.toml", HUB);
  fs.symlinkSync(path.join(lab, ".julix"), path.join(linked, ".julix"));
  bringIntoHub(new Folder(linked, { hub: true }));
  assert.deepEqual(files(lab), before, "through a link");
  assert.equal(fs.existsSync(path.join(linked, ".paperboat", "julix")), false);
});

test("a shared hub moves nothing for a guest", { skip }, async () => {
  const lab = path.join(tempDir("julix-intohub-"), "lab");
  put(lab, ".paperboat/hub.toml", HUB);
  put(lab, ".julix/boards/old.toml", BOARD);
  const before = files(lab);
  const guest = { actor: "current", name: "Rae", color: 1, session: crypto.randomUUID() };
  const mount = await mountShared(lab, { execute: false }, () => guest);
  try {
    const boards = await (await fetch(`http://127.0.0.1:${mount.port}/api/boards`)).json();
    assert.deepEqual(boards.boards, []);
    assert.deepEqual(files(lab), before);
  } finally {
    mount.close();
  }
});

test("two Julix servers opening the hub at the same moment move each Board once, whole", { skip }, async () => {
  const lab = path.join(tempDir("julix-intohub-"), "lab");
  put(lab, ".paperboat/hub.toml", HUB);
  const boards: Record<string, string> = {};
  for (let i = 0; i < 200; i++) {
    boards[`b${i}.toml`] = BOARD;
    boards[`b${i}/c1.json`] = `{"board":${i}}\n`;
    boards[`b${i}/c2.json`] = "{}\n";
  }
  for (const [f, text] of Object.entries(boards)) put(lab, `.julix/boards/${f}`, text);
  const url = (rel: string) => JSON.stringify(pathToFileURL(path.join(import.meta.dirname, "..", rel)).href);
  // each makes its Folder, says so, and moves when told: both at once
  const script = `import { Folder } from ${url("server/folder.ts")};
    import { bringIntoHub } from ${url("server/intoHub.ts")};
    const folder = new Folder(process.argv[1], { hub: true });
    process.stdin.once("data", () => { bringIntoHub(folder); process.exit(0); });
    console.log("ready");`;
  const two = [0, 1].map(() => spawn(process.execPath, ["--input-type=module", "-e", script, lab]));
  let said = "";
  for (const c of two) c.stderr.on("data", (d) => (said += d));
  await Promise.all(two.map((c) => once(c.stdout, "data")));
  const ended = two.map((c) => once(c, "exit"));
  for (const c of two) c.stdin.write("go\n");
  assert.deepEqual(await Promise.all(ended), [
    [0, null],
    [0, null],
  ]);
  assert.equal(said, "");
  assert.deepEqual(files(path.join(lab, ".paperboat", "julix", "boards")), boards);
  assert.deepEqual(files(path.join(lab, ".julix")), {});
});
