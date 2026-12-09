// Manage runtimes… (paperboat#69): the server runs `paperboat launcher --page runtimes --runtime julia`.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fakeCli, tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";

test("POST /api/launcher opens the Launcher on Runtimes › julia", { skip: process.platform === "win32" }, async () => {
  const tmp = tempDir("julix-launcher-");
  const cli = path.join(tmp, "paperboat"),
    seen = path.join(tmp, "args");
  fakeCli(cli, `#!/bin/sh\necho "$*" > ${seen}\necho '{}'\n`);
  const { call, close } = await startServer(null, { tmp, bin: cli, daemon: "real" });
  try {
    assert.equal((await call("POST", "/api/launcher", {})).status, 200);
    assert.equal(fs.readFileSync(seen, "utf8").trim(), "launcher --page runtimes --runtime julia --json");
  } finally {
    await close();
  }
});
