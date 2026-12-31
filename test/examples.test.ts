// Open example: in Ctrl K (paperboat#72, #75): the server asks `paperboat example list --app julix`, runs `example open <id>
// [--to <the workspace folder>]` and, for the banner's Copy, `example copy <id> --to <folder> --open`.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { serve } from "../server/main.ts";
import { tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";

const ENTRY = {
  id: "julix/01-matrices",
  app: "julix",
  kind: "julix",
  name: "01 Matrices",
  description: "Arrays and linear algebra",
  path: "/x/julix/01-matrices",
};

test("GET /api/examples lists them; open one in place, copy one, or say why not", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-examples-");
  const cli = path.join(tmp, "paperboat"),
    seen = path.join(tmp, "args"),
    work = path.join(tmp, "work");
  fs.mkdirSync(work);
  const COPY = { ...ENTRY, path: path.join(work, "01-matrices"), session: "s2" };
  fs.writeFileSync(
    cli,
    `#!/bin/sh
echo "$*" >> ${seen}
case "$*" in
  "example list --app julix --json") echo '${JSON.stringify([ENTRY, { name: "no id" }])}' ;;
  "hub list --json") echo '[]' ;;
  "example open julix/01-matrices --json"|"example open julix/01-matrices --to ${work} --json"|"example open julix/01-matrices --to /there --json") echo '${JSON.stringify({ ...ENTRY, session: "s1" })}' ;;
  "example copy julix/01-matrices --to ${work} --open --json") echo '${JSON.stringify(COPY)}' ;;
  "example copy julix/01-matrices --to /there --open --json") echo '{"error": "/there/01-matrices is there already; copy it to another folder"}'; exit 2 ;;
  "example open julix/newer --json") echo '{"error": "needs a newer Julix", "needs_app": {"app": "julix", "action": "update"}}'; exit 2 ;;
  "launcher --update --json") echo '{}' ;;
  *) echo '{"error": "no example; paperboat example list shows them"}'; exit 2 ;;
esac
`,
    { mode: 0o755 },
  );
  const { call, close } = await startServer(null, { tmp, bin: cli, daemon: "real" });
  try {
    assert.deepEqual(await call("GET", "/api/examples"), { status: 200, json: [ENTRY] });
    assert.deepEqual(await call("POST", "/api/examples/open", { id: "julix/01-matrices" }), {
      status: 200,
      json: { ...ENTRY, session: "s1" },
    });
    assert.deepEqual(await call("POST", "/api/examples/open", { id: "julix/nope" }), {
      status: 502,
      json: { error: "no example; paperboat example list shows them", id: "julix.msg.paperboat-failed" },
    });
    assert.equal((await call("POST", "/api/examples/open", { id: "--app" })).status, 502); // never passed on as an option
    // one that needs a newer Julix: the page offers it, and its key may go to Paperboat's update first
    assert.deepEqual(await call("POST", "/api/examples/open", { id: "julix/newer" }), {
      status: 409,
      json: { error: "needs a newer Julix", needs_app: { app: "julix", action: "update" } },
    });
    assert.equal((await call("POST", "/api/launcher", { page: "update" })).status, 200);
    // the banner's Copy: into a whole folder, the CLI's words when it can't
    assert.deepEqual(await call("POST", "/api/examples/copy", { id: "julix/01-matrices", to: work }), {
      status: 200,
      json: COPY,
    });
    assert.deepEqual(await call("POST", "/api/examples/copy", { id: "julix/01-matrices", to: "/there" }), {
      status: 502,
      json: {
        error: "/there/01-matrices is there already; copy it to another folder",
        id: "julix.msg.paperboat-failed",
      },
    });
    for (const to of ["--open", "-x", "work", "", 7])
      assert.equal((await call("POST", "/api/examples/copy", { id: "julix/01-matrices", to })).status, 400); // never reaches the CLI
    assert.equal((await call("POST", "/api/examples/copy", { id: "--open", to: work })).status, 502);
    // with a folder open, the example's Copy goes there
    assert.equal((await call("POST", "/api/workspace", { kind: "folder", path: work })).status, 200);
    assert.deepEqual(await call("POST", "/api/examples/open", { id: "julix/01-matrices" }), {
      status: 200,
      json: { ...ENTRY, session: "s1" },
    });
    // an example's window passes its own folder on (its workspace is the examples checkout), or none (null)
    assert.equal((await call("POST", "/api/examples/open", { id: "julix/01-matrices", to: "/there" })).status, 200);
    assert.equal((await call("POST", "/api/examples/open", { id: "julix/01-matrices", to: null })).status, 200);
    assert.equal((await call("POST", "/api/examples/open", { id: "julix/01-matrices", to: "work" })).status, 400); // never reaches the CLI
    assert.deepEqual(fs.readFileSync(seen, "utf8").trim().split("\n"), [
      "example list --app julix --index --json",
      "example list --app julix --json", // a CLI before --index (paperboat#296): what is installed
      "example open julix/01-matrices --json",
      "example open julix/nope --json",
      "example open julix/newer --json",
      "launcher --update --json",
      `example copy julix/01-matrices --to ${work} --open --json`,
      "example copy julix/01-matrices --to /there --open --json",
      "hub list --json", // a folder without a hub.toml: is it a hub the list knows, its file not there yet?
      `example open julix/01-matrices --to ${work} --json`,
      "example open julix/01-matrices --to /there --json",
      "example open julix/01-matrices --json",
    ]);
    // read once, as the server starts (the examples' folders are the read-only ones, server/examples.ts)
    assert.deepEqual(await call("GET", "/api/examples"), { status: 200, json: [ENTRY] });
    assert.equal(
      fs
        .readFileSync(seen, "utf8")
        .split("\n")
        .filter((l) => l === "example list --app julix --json").length,
      1,
    );
    // no Paperboat: no examples, and Julix works on
    process.env.PAPERBOAT_BIN = path.join(tmp, "no-such-paperboat");
    const bare = serve(null, { port: 0 }).server;
    try {
      await new Promise((r) => bare.once("listening", r));
      const r = await fetch(`http://127.0.0.1:${(bare.address() as { port: number }).port}/api/examples`);
      assert.deepEqual(await r.json(), []);
    } finally {
      bare.close();
    }
  } finally {
    await close();
  }
});

// A package's examples (paperboat#296): `example list --index` brings those of packages you don't have; opening one says
// what installs it (409, the CLI's `install`), its plan is the install's dry run, and Install installs it and reads the list again.
test("examples of packages you don't have: listed, offered on open, planned, installed, then listed as installed", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-pkg-examples-");
  const cli = path.join(tmp, "paperboat"),
    seen = path.join(tmp, "args"),
    done = path.join(tmp, "installed");
  const OFFERED = {
    id: "julixplot/03-plots",
    app: "julix",
    kind: "",
    name: "03-plots",
    description: "Plots",
    path: null,
    root: null,
    source: "index",
    package: "julixplot",
    version: "0.2.0",
    index: "paperboatlab",
  };
  const HAVE = {
    ...OFFERED,
    kind: "julix",
    name: "03 Plots",
    path: path.join(tmp, "home/examples/julixplot/03-plots"),
    root: path.join(tmp, "home/examples"),
    source: "package",
  };
  const PLAN = {
    dry_run: true,
    ok: true,
    addons: [
      { kind: "julia-package", name: "JulixPlot", state: "install" },
      { kind: "example", name: "julixplot/03-plots", state: "install" },
    ],
  };
  fs.writeFileSync(
    cli,
    `#!/bin/sh
echo "$*" >> ${seen}
case "$*" in
  "example list --app julix --index --json") if [ -e ${done} ]; then echo '${JSON.stringify([ENTRY, HAVE])}'; else echo '${JSON.stringify([ENTRY, OFFERED])}'; fi ;;
  "hub list --json") echo '[]' ;;
  "example open julixplot/03-plots --json") echo '{"error": "julixplot/03-plots is an example in package julixplot 0.2.0, which is not installed: paperboat package install julixplot", "install": {"package": "julixplot", "version": "0.2.0", "command": "paperboat package install julixplot"}}'; exit 2 ;;
  "package install julixplot --dry-run --json") echo '${JSON.stringify(PLAN)}' ;;
  "package install julixplot --json") touch ${done}; echo '{"ok": true}' ;;
  *) echo '{"error": "no"}'; exit 2 ;;
esac
`,
    { mode: 0o755 },
  );
  const { call, close } = await startServer(null, { tmp, bin: cli, daemon: "real" });
  try {
    const { path: _p, root: _r, ...offered } = OFFERED;
    assert.deepEqual(await call("GET", "/api/examples"), { status: 200, json: [ENTRY, { ...offered, path: "" }] });
    const open = await call("POST", "/api/examples/open", { id: "julixplot/03-plots" });
    assert.equal(open.status, 409);
    assert.deepEqual(open.json.install, {
      package: "julixplot",
      version: "0.2.0",
      command: "paperboat package install julixplot",
    });
    assert.deepEqual(await call("POST", "/api/examples/plan", { package: "julixplot" }), { status: 200, json: PLAN });
    for (const pkg of ["--json", "-x", "Julix Plot", "", 7])
      assert.notEqual((await call("POST", "/api/examples/plan", { package: pkg })).status, 200); // a name, never an option
    const after = await call("POST", "/api/examples/install", { package: "julixplot" });
    assert.equal(after.status, 200);
    assert.deepEqual(
      after.json.map((e: { id: string; source?: string }) => [e.id, e.source]),
      [
        ["julix/01-matrices", undefined],
        ["julixplot/03-plots", "package"],
      ],
    );
    assert.ok(!fs.readFileSync(seen, "utf8").includes("package install --json"), "never without a name");
  } finally {
    await close();
  }
});

test("an install with a hub open asks Paperboat to list the package in it, from 0.19.1", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-hub-install-");
  const cli = path.join(tmp, "paperboat"),
    daemon = path.join(tmp, "paperboatd"), // only its --version is asked
    seen = path.join(tmp, "args"),
    hub = path.join(tmp, "study");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h1"\nname = "Study"\n');
  fs.writeFileSync(cli, `#!/bin/sh\necho "$*" >> ${seen}\necho '[]'\n`, { mode: 0o755 });
  const is = (v: string) => fs.writeFileSync(daemon, `#!/bin/sh\necho "paperboatd ${v}"\n`, { mode: 0o755 });
  is("0.19.1");
  const { call, close } = await startServer(hub, { tmp, bin: cli, env: { PAPERBOATD: daemon } });
  const root = fs.realpathSync(hub);
  const install = async (v: string) => {
    is(v);
    fs.rmSync(seen, { force: true });
    assert.equal((await call("POST", "/api/examples/install", { package: "tanks" })).status, 200);
    return fs
      .readFileSync(seen, "utf8")
      .split("\n")
      .find((l) => l.startsWith("package install"));
  };
  try {
    assert.equal(await install("0.19.1"), `package install tanks --hub ${root} --json`);
    assert.equal(await install("0.20.0-dev"), `package install tanks --hub ${root} --json`);
    assert.equal(await install("0.19.0"), "package install tanks --json");
    assert.equal((await call("POST", "/api/workspace", { kind: "folder", path: tmp })).status, 200);
    assert.equal(await install("0.19.1"), "package install tanks --json"); // no hub open: nothing to list it in
  } finally {
    await close();
  }
});

test("POST /api/apps/reopen runs dry-run and --example, validates inputs, and fails cleanly on older Paperboat", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-reopen-route-");
  const cli = path.join(tmp, "paperboat"),
    seen = path.join(tmp, "args"),
    oldFlag = path.join(tmp, "old");
  fs.writeFileSync(
    cli,
    `#!/bin/sh
echo "$*" >> ${seen}
case "$1 $2" in
  "app update"|"app install")
    if [ -e ${oldFlag} ]; then echo '{"msg":"paperboat.msg.unknown-flag","error":"unknown flag --reopen"}'; exit 2; fi
    case " $* " in
      *" --dry-run "*) echo '{"app":"julix","ends":[{"kind":"people","words":"2 people are in Lab; what runs there ends"}]}'; exit 0 ;;
      *) echo '{"handed":true}'; exit 0 ;;
    esac ;;
  *) echo '[]'; exit 0 ;;
esac
`,
    { mode: 0o755 },
  );
  const { call, close } = await startServer(null, { tmp, bin: cli, daemon: "real" });
  try {
    assert.deepEqual(await call("POST", "/api/apps/reopen", { action: "update", app: "julix", dry: true }), {
      status: 200,
      json: { app: "julix", ends: [{ kind: "people", words: "2 people are in Lab; what runs there ends" }] },
    });
    assert.deepEqual(
      await call("POST", "/api/apps/reopen", { action: "update", app: "julix", example: "julix/01-matrices" }),
      { status: 200, json: { handed: true } },
    );
    assert.equal((await call("POST", "/api/apps/reopen", { action: "remove", app: "julix" })).status, 400);
    assert.equal((await call("POST", "/api/apps/reopen", { action: "update", app: "--bad" })).status, 400);
    assert.equal(
      (await call("POST", "/api/apps/reopen", { action: "update", app: "julix", example: "--bad" })).status,
      400,
    );
    fs.writeFileSync(oldFlag, "");
    assert.equal((await call("POST", "/api/apps/reopen", { action: "update", app: "julix", dry: true })).status, 502);
    assert.deepEqual(
      fs
        .readFileSync(seen, "utf8")
        .trim()
        .split("\n")
        .filter((l) => l.startsWith("app ")),
      [
        "app update julix --reopen --dry-run --json",
        "app update julix --reopen --example julix/01-matrices --json",
        "app update julix --reopen --dry-run --json",
      ],
    );
  } finally {
    await close();
  }
});
