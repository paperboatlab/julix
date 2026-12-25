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

test("follow hears a paperboatd that starts later or again, says that the list may have changed, and starts none", {
  skip: process.platform === "win32" && "a Unix socket",
}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "julix-follow-")),
    sock = path.join(dir, "control.sock"),
    started = path.join(dir, "started"),
    daemon = path.join(dir, "paperboatd"),
    restore = setEnv({ PAPERBOATD: daemon });
  fs.writeFileSync(daemon, `#!/bin/sh\ntouch '${started}'\n`, { mode: 0o755 });
  const control = new Control(sock),
    heard: unknown[] = [];
  control.onEvent = (e) => heard.push(e.event);
  const conns = new Set<net.Socket>();
  const server = net.createServer((c) => {
    conns.add(c.on("error", () => {}));
    c.on("data", (d) => {
      const { id, op } = JSON.parse(String(d));
      c.write(`${JSON.stringify({ id, ok: true, result: {} })}\n`);
      if (op === "subscribe") c.write(`${JSON.stringify({ event: "packages.changed" })}\n`);
    });
  });
  try {
    await control.follow(20); // none runs: no error
    assert.equal(control.connected, false);
    await new Promise<void>((up) => server.listen(sock, up));
    const until = async (n: number) => {
      for (let i = 0; i < 100 && heard.length < n; i++) await new Promise((r) => setTimeout(r, 20));
      return heard.toSorted();
    };
    assert.deepEqual(await until(2), ["list.changed", "packages.changed"]);
    await control.follow(20);
    assert.equal(conns.size, 1, "one connection");
    for (const c of conns) c.destroy(); // paperboatd went, and another runs
    assert.deepEqual(await until(4), ["list.changed", "list.changed", "packages.changed", "packages.changed"]);
    assert.equal(conns.size, 2);
    assert.equal(fs.existsSync(started), false, "follow starts no paperboatd");
  } finally {
    control.close();
    for (const c of conns) c.destroy();
    server.close();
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
    await control.follow(20);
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
