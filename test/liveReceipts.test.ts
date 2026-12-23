import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { test } from "node:test";
import { Folder } from "../server/folder.ts";
import { destination } from "../server/liveDocument.ts";
import { serveShared } from "../server/shared.ts";
import { listening, portOf } from "./server.ts";
import { heldReply } from "./heldReply.ts";

for (const success of [false, true])
  test(`a rejoin supersedes a delayed Save ${success ? "success" : "failure"} with missed notices`, async (t) => {
    const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "reply-")), { hub: true });
    const file = "example.jl";
    folder.create(".paperboat/hub.toml", 'id = "h_reply"\n');
    folder.create(file, "\ufeffa = 1\r\nb = 2");
    const cookies: string[] = [crypto.randomUUID(), crypto.randomUUID()];
    const shared = serveShared(folder, (req) => {
      const cookie = req.headers.cookie;
      return cookie && cookies.includes(cookie) ? { session: cookie, name: "Test", color: 1 } : undefined;
    });
    t.after(() => {
      shared.close();
      fs.rmSync(folder.root, { recursive: true, force: true });
    });
    await listening(shared.server);
    await heldReply(`http://127.0.0.1:${portOf(shared.server)}/`, cookies, folder.root, file, success);
  });

test("a live copy never reaches the hub's own files, its Boards included", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hub-own-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const hub = new Folder(root, { hub: true });
  const own = [
    ".paperboat/hub.toml",
    ".paperboat/reader.toml",
    ".paperboat/trash/2026-12-21T10-00-00-000Z-a1b2c3/gone.jl",
    ".paperboat/trash/2026-12-21T10-00-00-000Z-a1b2c3/trashed.json",
    ".paperboat/julix/figures/r1/run.json",
    ".paperboat/julix/recovery/a1/b2.jl",
    ".paperboat/julix/boards/plots.toml",
    ".paperboat/julix/boards/plots/c1.json",
    ".paperboat/julix/boards/plots.json",
    ".paperboat/julix/boards/../../hub.toml",
    ".paperboat/julix/boards/.toml",
    ".paperboat/x.jl",
    ".julix/boards/plots.toml",
    ".malachite/hub.toml",
  ];
  for (const file of own) {
    hub.create(file, "a = 1\n");
    assert.throws(
      () => destination(hub, file),
      (e: Error) => e.message.startsWith("Invalid destination: ") && e.message.includes(file),
      file,
    );
  }
});
