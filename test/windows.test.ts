// The server hands a page's word of its window to the session's holder (the kit's holdWindows), from its own pages only,
// and says whether something runs.
import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { setEnv, tempDir } from "./helpers.ts";

test("a window's request and socket go to the holder, another page's do not, and the server says it runs nothing", {
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("jx-windows-"),
    restoreEnv = setEnv({ PAPERBOAT_HOME: path.join(tmp, "home"), XDG_CONFIG_HOME: path.join(tmp, "config") });
  const heard: string[] = [];
  const ours = (url = "") => url.startsWith("/__paperboat/window");
  const julix = serve(null, {
    port: 0,
    control: new Control(path.join(tmp, "control.sock"), false),
    windows: {
      request: (req, res) => {
        if (!ours(req.url)) return false;
        heard.push(`${req.method} ${req.url}`);
        res.end("{}");
        return true;
      },
      upgrade: (req, socket) => {
        if (!ours(req.url)) return false;
        heard.push(`socket ${req.url}`);
        socket.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n");
        return true;
      },
      close: () => heard.push("closed"),
    },
  });
  const { server } = julix;
  try {
    if (!server.listening) await once(server, "listening");
    const at = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    const post = (headers: Record<string, string> = {}) =>
      fetch(`http://${at}/__paperboat/window?page=a`, { method: "POST", headers });
    assert.equal((await post()).status, 200);
    assert.equal((await post({ Origin: "http://elsewhere.example" })).status, 403);
    // a page's socket says its origin (node's sends one only when told)
    const socket = async (origin: string) =>
      once(new WebSocket(`ws://${at}/__paperboat/window?page=a`, { headers: { origin } } as never), "error");
    await socket("http://elsewhere.example");
    await socket(`http://${at}`);
    assert.deepEqual(heard, ["POST /__paperboat/window?page=a", "socket /__paperboat/window?page=a"]);
    assert.equal(julix.busy(), false);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    assert.equal(heard.at(-1), "closed");
    restoreEnv();
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
