// Morph mode (paperboat-ui#116): a file another app opens. GET /api/apps lists all apps with the types
// each opens (apps.toml `opens`); POST /api/apps/open runs `paperboat app open <app> <folder> --no-open` and answers
// that app's page at the file.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fakeCli, tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";

test("another app's file: the apps and their types, that app's page at the file", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-apps-");
  const cli = path.join(tmp, "paperboat"),
    seen = path.join(tmp, "args"),
    dir = path.join(tmp, "work");
  fs.mkdirSync(path.join(dir, "notes"), { recursive: true });
  fs.writeFileSync(path.join(dir, "notes/step response.md"), "# Step\n");
  fakeCli(
    cli,
    `#!/bin/sh
echo "$*" >> ${seen}
case "$1 $2" in
  "app list") echo '[{"name":"malachite","label":"Malachite","installed":{"version":"0.1.0"},"opens":["md"]},{"name":"articula","label":"Articula","installed":null,"opens":["mo"]}]' ;;
  "app open") echo '{"url":"http://127.0.0.1:30474"}' ;;
  *) echo '{}' ;;
esac
`,
  );
  const { call, close } = await startServer(dir, { tmp, bin: cli, daemon: "real" });
  try {
    await call("GET", "/api/workspace");

    assert.deepEqual((await call("GET", "/api/apps")).json, [
      { name: "malachite", label: "Malachite", opens: ["md"], installed: true },
      { name: "articula", label: "Articula", opens: ["mo"], installed: false },
    ]);

    const r = await call("POST", "/api/apps/open", { app: "malachite", path: "notes/step response.md" });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { url: "http://127.0.0.1:30474/?open=notes%2Fstep%20response.md" });
    assert.match(fs.readFileSync(seen, "utf8"), new RegExp(`^app open malachite ${dir} --no-open --json$`, "m"));
    assert.equal(
      (await call("POST", "/api/apps/open", { app: "articula", path: "notes/step response.md" })).status,
      409,
    ); // not installed
    assert.equal((await call("POST", "/api/apps/open", { app: "malachite", path: "notes/gone.md" })).status, 404);
  } finally {
    await close();
  }
});

test("Ctrl K's list is Paperboat's, null from one that has none; another app's page is on the folder, else its Start page", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-list-"),
    seen = path.join(tmp, "args"),
    dir = path.join(tmp, "work");
  fs.mkdirSync(dir);
  const cli = (list: string) =>
    fakeCli(
      path.join(tmp, "paperboat"),
      `#!/bin/sh
echo "$*" >> ${seen}
case "$1 $2" in
  "app list") echo '[{"name":"malachite","label":"Malachite","installed":{},"opens":["md"]},{"name":"articula","label":"Articula","installed":null,"opens":["mo"]}]' ;;
  "app open") echo '{"url":"http://127.0.0.1:30474"}' ;;
  "list --json") ${list} ;;
  *) echo '{}' ;;
esac
`,
    );
  const rows = [{ id: "app:malachite", kind: "app", label: "Malachite", installed: true }];
  const { call, close } = await startServer(dir, { tmp, bin: cli(`echo '${JSON.stringify(rows)}'`) });
  try {
    assert.deepEqual((await call("GET", "/api/list")).json, rows);
    assert.deepEqual((await call("POST", "/api/apps/page", { app: "malachite" })).json, {
      url: "http://127.0.0.1:30474/",
    });
    await call("POST", "/api/launcher", { page: "apps" });
    const said = () => fs.readFileSync(seen, "utf8").split("\n");
    assert.ok(said().includes(`app open malachite ${dir} --no-open --json`));
    assert.ok(said().includes("launcher --page apps --json"));
    assert.equal((await call("POST", "/api/apps/page", { app: "articula" })).status, 409, "not installed");
    assert.equal((await call("POST", "/api/apps/page", { app: "--help" })).status, 409, "no app");
    // 0.15's answer to a command it doesn't know
    cli(`echo '{"error":"no command","msg":"paperboat.msg.no-command"}'; exit 2`);
    assert.equal((await call("GET", "/api/list")).json, null);
    await call("POST", "/api/workspace", { kind: null });
    await call("POST", "/api/apps/page", { app: "malachite" });
    assert.ok(said().includes("app open malachite --start --no-open --json"));
  } finally {
    await close();
  }
});
// trial: a change in a pull request
