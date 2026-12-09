// The control client: a missing paperboatd fails at once, says what to do, and doesn't end the server.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Control } from "../server/control.ts";

test("a $PAPERBOATD that isn't there fails at once and says so, and the process lives on", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "julix-control-"));
  const was = process.env.PAPERBOATD;
  process.env.PAPERBOATD = path.join(dir, "missing-paperboatd");
  try {
    const t0 = Date.now();
    await assert.rejects(new Control(path.join(dir, "control.sock")).call("status"), (e: Error) => {
      assert.match(
        e.message,
        /^paperboatd couldn't start \(.*missing-paperboatd: spawn .*ENOENT\): install Paperboat \(the paperboat-cli package\), or set PAPERBOATD/,
      );
      return true;
    });
    assert.ok(Date.now() - t0 < 2000, "not the 20 s wait");
  } finally {
    if (was === undefined) delete process.env.PAPERBOATD;
    else process.env.PAPERBOATD = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
