// Morph mode (paperboat-ui#116): a file another app opens. GET /api/apps lists the installed apps with the types
// each opens (apps.toml `opens`); POST /api/apps/open runs `paperboat app open <app> <folder> --no-open` and answers
// that app's page at the file; settings.json carries `open` and `keepMinutes` for the kit's OpenSetting.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { serve } from "../server/main.ts";

test("another app's file: the apps and their types, that app's page at the file, and the morph settings", { skip: process.platform === "win32" }, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-apps-")));
  const cli = path.join(tmp, "paperboat"), seen = path.join(tmp, "args"), dir = path.join(tmp, "work");
  fs.mkdirSync(path.join(dir, "notes"), { recursive: true });
  fs.writeFileSync(path.join(dir, "notes/step response.md"), "# Step\n");
  fs.writeFileSync(cli, `#!/bin/sh
echo "$*" >> ${seen}
case "$1 $2" in
  "app list") echo '[{"name":"malachite","label":"Malachite","installed":{"version":"0.1.0"},"opens":["md"]},{"name":"articula","label":"Articula","installed":null,"opens":["mo"]}]' ;;
  "app open") echo '{"url":"http://127.0.0.1:30474"}' ;;
  *) echo '{}' ;;
esac
`, { mode: 0o755 });
  const env = { PAPERBOAT_HOME: process.env.PAPERBOAT_HOME, PAPERBOAT_BIN: process.env.PAPERBOAT_BIN };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home"); process.env.PAPERBOAT_BIN = cli;
  const { server } = serve(dir, 0);
  try {
    await new Promise((r) => server.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const call = (method: string, route: string, body?: object) =>
      fetch(base + route, { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) });
    await call("GET", "/api/workspace");

    assert.deepEqual(await (await call("GET", "/api/apps")).json(), [{ name: "malachite", label: "Malachite", opens: ["md"] }]);

    const r = await call("POST", "/api/apps/open", { app: "malachite", path: "notes/step response.md" });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { url: "http://127.0.0.1:30474/?open=notes%2Fstep%20response.md" });
    assert.match(fs.readFileSync(seen, "utf8"), new RegExp(`^app open malachite ${dir} --no-open --json$`, "m"));
    assert.equal((await call("POST", "/api/apps/open", { app: "articula", path: "notes/step response.md" })).status, 409);   // not installed
    assert.equal((await call("POST", "/api/apps/open", { app: "malachite", path: "notes/gone.md" })).status, 404);

    assert.equal((await call("PUT", "/api/settings", { open: "window", keepMinutes: 5 })).status, 200);
    const s = await (await call("GET", "/api/settings")).json();
    assert.equal(s.open, "window");
    assert.equal(s.keepMinutes, 5);
    assert.equal((await call("PUT", "/api/settings", { open: "tab" })).status, 400);
    assert.equal((await call("PUT", "/api/settings", { keepMinutes: 99_999 })).status, 400);
    assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, "home/settings.json"), "utf8")).keepMinutes, 5);
  } finally {
    server.close();
    for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
