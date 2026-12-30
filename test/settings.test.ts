// settings.json, every app's (paperboat-ui#124): GET is the file as it is, PUT a patch of the keys that changed, written
// by `paperboat settings set` (the CLI's lock; here a stand-in that merges as it does), and a change made anywhere
// reaches the page on /events at once.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fakeCli, tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";
import { openStream } from "./stream.ts";

test("settings.json: the file as it is, a per-key patch, and every change pushed to the page", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-settings-");
  const home = path.join(tmp, "home"),
    file = path.join(home, "settings.json");
  const cli = path.join(tmp, "paperboat"),
    seen = path.join(tmp, "args");
  fakeCli(
    cli,
    `#!/usr/bin/env node
const fs = require("node:fs"), f = ${JSON.stringify(file)};
const input = process.argv[2] === "settings" ? fs.readFileSync(0, "utf8") : "";
fs.appendFileSync(${JSON.stringify(seen)}, process.argv.slice(2).join(" ") + " < " + input + "\\n");
if (process.argv[2] !== "settings") { console.log("[]"); process.exit(0); }
const s = JSON.parse(fs.readFileSync(f, "utf8")), p = JSON.parse(input);
for (const [k, v] of Object.entries(p)) if (["string", "number", "boolean"].includes(typeof v)) s[k] = v;
s.rev = (s.rev ?? 0) + 1;
fs.writeFileSync(f, JSON.stringify(s));
console.log(JSON.stringify(s));
`,
  );
  fs.mkdirSync(home);
  fs.writeFileSync(file, JSON.stringify({ version: 1, theme: "dark", "malachite.noteSize": 1.25 }));
  const { url, close } = await startServer(null, { tmp, home, bin: cli, daemon: "real" });
  const base = url.replace(/\/$/, "");
  const events = new AbortController();
  try {
    const put = (b: object) =>
      fetch(`${base}/api/settings`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(b),
      });
    assert.deepEqual(await (await fetch(`${base}/api/settings`)).json(), {
      version: 1,
      theme: "dark",
      "malachite.noteSize": 1.25,
    });

    // a patch goes to the CLI as it came, on its stdin (no argv limit) (the CLI merges it under its lock), and the answer is the file as written
    const r0 = await put({ scale: 1.25, open: "window" });
    assert.equal(r0.status, 200);
    assert.ok(
      fs.readFileSync(seen, "utf8").split("\n").includes(`settings set --json < {"scale":1.25,"open":"window"}`),
    ); // the patch on stdin
    assert.deepEqual(await r0.json(), {
      version: 1,
      theme: "dark",
      "malachite.noteSize": 1.25,
      scale: 1.25,
      open: "window",
      rev: 1,
    });

    // the page's first frame is in the user's theme: the server puts it on <html> before the script runs
    if (fs.existsSync(new URL("../dist/index.html", import.meta.url))) {
      assert.match(await (await fetch(`${base}/`)).text(), /<html[^>]* data-theme="dark"/);
    }

    // another app writes the file (as the servers do: a temp file renamed over it): the page hears the file as it is
    const got: unknown[] = [];
    const r = await openStream(`${base}/events`, { signal: events.signal });
    const reader = r.body.getReader(),
      dec = new TextDecoder();
    void (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return;
          for (const m of dec.decode(value).matchAll(/^data: (.*)$/gm)) got.push(JSON.parse(m[1]));
        }
      } catch {
        /* aborted */
      }
    })();
    await new Promise((z) => setTimeout(z, 200));
    fs.writeFileSync(`${file}.other.tmp`, JSON.stringify({ version: 1, theme: "light", scale: 1.25 }));
    fs.renameSync(`${file}.other.tmp`, file);
    const deadline = Date.now() + 5000;
    const theirs = { type: "settings", settings: { version: 1, theme: "light", scale: 1.25 } };
    while (!got.some((e) => JSON.stringify(e) === JSON.stringify(theirs)) && Date.now() < deadline)
      await new Promise((z) => setTimeout(z, 50));
    assert.deepEqual(got.at(-1), theirs); // (this page's own PUT is heard too, before it)
  } finally {
    events.abort();
    await close();
  }
});

test("a computer with no file watcher left (EMFILE): Julix opens the folder, and a reload reads the settings", async (t) => {
  const tmp = tempDir("julix-unwatched-");
  const home = path.join(tmp, "home"),
    lab = path.join(tmp, "Furuta Lab");
  fs.mkdirSync(home);
  fs.mkdirSync(lab);
  fs.writeFileSync(path.join(home, "settings.json"), '{"theme":"dark"}');
  t.mock.method(fs, "watch", () => {
    throw Object.assign(new Error("EMFILE: too many open files, watch"), { code: "EMFILE" });
  });
  const log = t.mock.method(console, "error", () => {});
  const { call, close } = await startServer(lab, { tmp, home });
  try {
    assert.equal((await call("GET", "/api/workspace")).json.workspace.root, lab);
    assert.equal((await call("GET", "/api/settings")).json.theme, "dark");
    fs.writeFileSync(path.join(home, "settings.json"), '{"theme":"light"}');
    assert.equal((await call("GET", "/api/settings")).json.theme, "light");
    const said = log.mock.calls.map((c) => String(c.arguments[0]));
    assert.ok(
      said.some((l) => /settings\.json isn't watched: EMFILE/.test(l)),
      said.join("\n"),
    );
  } finally {
    await close();
  }
});
