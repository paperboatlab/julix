// The control client: a missing paperboatd fails at once, says what to do, and doesn't end the server; a client that
// was closed opens no connection again.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { Control } from "../server/control.ts";
import { setEnv } from "./helpers.ts";

test("a $PAPERBOATD that isn't there fails at once and says so, and the process lives on", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "julix-control-"));
  const restore = setEnv({ PAPERBOATD: path.join(dir, "missing-paperboatd") });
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
    restore();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a closed connection stays closed, whoever still asks through it: a start of Julia goes on for a while", {
  timeout: 20_000,
}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "julix-control-")),
    sock = path.join(dir, "control.sock");
  let opened = 0;
  const paperboatd = net.createServer((c) => {
    opened++;
    c.on("error", () => {});
    c.on("data", (d) => {
      for (const line of String(d).split("\n").filter(Boolean))
        c.write(`${JSON.stringify({ id: JSON.parse(line).id, ok: true, result: {} })}\n`);
    });
  });
  await new Promise<void>((r) => paperboatd.listen(sock, r));
  try {
    const control = new Control(sock, false),
      gone = new Promise<void>((r) => (control.onClose = r));
    await control.call("volumes");
    control.close();
    await gone;
    await assert.rejects(control.call("volumes"), /paperboatd/);
    assert.equal(opened, 1);
    // closed while it opens
    const late = new Control(sock, false),
      opening = late.connect();
    late.close();
    await assert.rejects(opening, /paperboatd/);
    assert.equal(late.connected, false);
  } finally {
    await new Promise((r) => paperboatd.close(r)); // it ends once no connection is left
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
