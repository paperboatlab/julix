// A writing request is taken only as application/json, by Julix's own server and by a share: sent as anything else, or
// without a type, it is refused and the files stay as they are.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Folder } from "../server/folder.ts";
import { serveShared } from "../server/shared.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { listening, portOf, startServer } from "./server.ts";

/** Types that aren't JSON's; "" sends none. */
const OTHERS = ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data", "application/jsonp", ""];

/** A request whose body is sent with `type` as its content type, "" with none. */
const sent = (url: string, method: string, type: string, body?: object, headers: Record<string, string> = {}) =>
  fetch(url, {
    method,
    headers: { ...headers, ...(type && { "content-type": type }) },
    // bytes, so that fetch adds no type of its own
    body: body && new TextEncoder().encode(JSON.stringify(body)),
  });

test("Julix's server writes only what is sent as JSON", async (t) => {
  const tmp = tempDir("julix-type-"),
    ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat"),
    file = path.join(ws, "a.jl");
  fs.mkdirSync(ws);
  quietCli(cli);
  fs.writeFileSync(file, "a = 1\n");
  const app = await startServer(ws, { tmp, bin: cli });
  t.after(() => app.close());
  const put = (type: string) => sent(`${app.url}api/file?path=a.jl`, "PUT", type, { text: "a = 2\n" });
  for (const type of OTHERS) {
    const no = await put(type);
    assert.deepEqual([no.status, ((await no.json()) as { id: string }).id], [415, "julix.msg.bad-request"], type);
    assert.equal(fs.readFileSync(file, "utf8"), "a = 1\n", type);
  }
  // one without a body says so too
  const made = await sent(`${app.url}api/new`, "POST", "text/plain");
  assert.equal(made.status, 415);
  assert.equal((await put("Application/JSON; charset=utf-8")).status, 200);
  assert.equal(fs.readFileSync(file, "utf8"), "a = 2\n");
});

test("a share writes only what is sent as JSON", async (t) => {
  const folder = new Folder(tempDir("julix-type-hub-"), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_type"\n');
  const shared = serveShared(folder, () => ({ session: "s", name: "Rae", color: 1 }));
  t.after(() => shared.close());
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}`;
  const ask = (method: string, route: string, type: string, body?: object) =>
    sent(url + route, method, type, body, { origin: url });
  const board = { board: { name: "Plots", columns: 6, card: [] }, rev: null, fresh: true };
  const boards = async () => ((await (await fetch(`${url}/api/boards`)).json()) as { boards: unknown[] }).boards.length;
  for (const type of OTHERS) assert.equal((await ask("PUT", "/api/boards/plots", type, board)).status, 415, type);
  assert.equal(await boards(), 0);
  assert.equal((await ask("PUT", "/api/boards/plots", "application/json", board)).status, 200);
  // a removal has no body, and says its type all the same
  assert.equal((await ask("DELETE", "/api/boards/plots", "")).status, 415);
  assert.equal(await boards(), 1);
  assert.equal((await ask("DELETE", "/api/boards/plots", "application/json")).status, 200);
  assert.equal(await boards(), 0);
});
