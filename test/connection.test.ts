// Whose program a connection to the server is (the kit's ownUserOnly): the user's own work as ever, a second user of the
// computer gets one sentence, whatever is asked. That user is made with sudo or podman, else the test is skipped.
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { setEnv, tempDir } from "./helpers.ts";

const somebody = [
  ["sudo", "-n", "-u", "nobody"],
  ["podman", "unshare", "setpriv", "--reuid=33", "--clear-groups"],
].find(([c, ...rest]) => spawnSync(c, [...rest, "true"]).status === 0);

test("the server answers the user it runs as, and a second user of the computer with one sentence", {
  skip: !somebody && "neither sudo nor podman lets this be another user",
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("jx-whose-"),
    dir = path.join(tmp, "work"),
    main = path.join(dir, "main.jl"),
    restoreEnv = setEnv({ PAPERBOAT_HOME: path.join(tmp, "home"), XDG_CONFIG_HOME: path.join(tmp, "config") });
  fs.mkdirSync(dir);
  fs.writeFileSync(main, "swing = 1\n");
  // no Julia: a Control on a socket nothing listens on, never started
  const { server, ready } = serve(dir, { port: 0, control: new Control(path.join(tmp, "control.sock"), false) });
  try {
    if (!server.listening) await new Promise((r) => server.once("listening", r));
    await ready;
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      file = `${url}/api/file?path=main.jl`;
    const mine = await fetch(file);
    assert.equal(mine.status, 200);
    assert.match(await mine.text(), /swing = 1/);

    const [as, ...rest] = somebody ?? [];
    const write = ["-X", "PUT", "-H", "Content-Type: application/json", "-d", '{"text":"taken = 1\\n"}'];
    for (const ask of [[url], [file], [...write, file], [`${url}/events`]]) {
      const curl = [...rest, "curl", "-si", "--max-time", "20", ...ask];
      const { stdout } = await promisify(execFile)(as, curl);
      assert.match(stdout, /^HTTP\/1\.1 403 [\s\S]*\r\n\r\nThis Julix belongs to another user of this computer\.\n$/);
    }
    assert.equal(fs.readFileSync(main, "utf8"), "swing = 1\n");
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    restoreEnv();
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
