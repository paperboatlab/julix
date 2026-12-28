// A guest the host takes out of a shared hub reads who did it, with a script open or without. Paperboat then refuses
// every request of theirs with who it was, and ends their streams: a server in front of the page does that here, at the
// hub's address as Paperboat's gateway serves it.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { test } from "node:test";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip } from "./browser.ts";
import { tempDir } from "./helpers.ts";
import { listening, portOf } from "./server.ts";

async function gateway(port: number) {
  let out = false;
  const open = new Set<{ destroy(): void }>();
  const at = (url: string) => url.replace(/^\/h\/one\/julix(?=\/)/, "");
  const headers = (h: http.IncomingHttpHeaders) => ({
    ...h,
    host: `127.0.0.1:${port}`,
    ...(h.origin && { origin: `http://127.0.0.1:${port}` }),
  });
  const server = http.createServer((req, res) => {
    const json = (status: number, body: object) =>
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (out) return void json(401, { gone: { by: "Ada" } });
    if (req.url === "/h/one/auth/workspace")
      return void json(200, { id: "one", name: "Furuta Lab", apps: [], scripts: ["swing.jl"], people: [] });
    if (!req.url?.startsWith("/h/one/julix/")) return void res.writeHead(404).end();
    open.add(res);
    res.on("close", () => open.delete(res));
    const on = http.request(
      { host: "127.0.0.1", port, path: at(req.url), method: req.method, headers: headers(req.headers) },
      (r) => r.pipe(res.writeHead(r.statusCode!, r.headers)),
    );
    on.on("error", () => res.destroy());
    req.pipe(on);
  });
  server.on("upgrade", (req, socket) => {
    if (out) return void socket.destroy();
    open.add(socket);
    const on = net.connect(port, "127.0.0.1", () => {
      const lines = Object.entries(headers(req.headers)).map(([k, v]) => `${k}: ${v}`);
      on.write(`GET ${at(req.url!)} HTTP/1.1\r\n${lines.join("\r\n")}\r\n\r\n`);
      on.pipe(socket).pipe(on);
    });
    for (const s of [on, socket])
      s.on("error", () => {
        on.destroy();
        socket.destroy();
      });
  });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  return {
    url: `http://127.0.0.1:${(server.address() as net.AddressInfo).port}/h/one/julix/`,
    takeOut() {
      out = true;
      for (const c of open) c.destroy();
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

for (const script of [false, true])
  test(`a guest taken out ${script ? "with text the hub hasn't saved" : "with no script open"} reads who did it`, {
    skip,
  }, async (t) => {
    const root = tempDir("julix-taken-out-");
    const folder = new Folder(root, { hub: true });
    folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
    folder.create("swing.jl", "x = 1\n");
    const bo: Access = { session: "session-bo", actor: "bo", name: "Bo", color: 1, execute: false };
    const shared = serveShared(folder, () => bo);
    await listening(shared.server);
    const front = await gateway(portOf(shared.server));
    const browser = await launch();
    t.after(async () => {
      await browser.close();
      front.close();
      shared.close();
      fs.rmSync(root, { recursive: true, force: true });
    });
    const page = await (await browser.newContext()).newPage();
    page.setDefaultTimeout(10_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(script ? `${front.url}?open=swing.jl` : front.url);
    if (script) {
      // a file that can't be written: what is typed stays only here
      fs.chmodSync(path.join(root, "swing.jl"), 0o444);
      await page.locator(".cm-content").focus();
      await page.keyboard.type("y");
      await page.getByText(/Write failed/).waitFor();
    } else await page.locator(".filesp").getByText("swing.jl", { exact: true }).waitFor();
    // the page has heard who is here
    await page.getByRole("button", { name: /^Hub: Furuta Lab/ }).waitFor();
    front.takeOut();
    const box = page.getByRole("dialog", { name: "Taken out of this hub" });
    await box.getByText("Ada has taken you out of this hub.").waitFor();
    await box.getByText("To come back, ask for a new invitation.").waitFor();
    assert.equal(await box.getByRole("button", { name: "Download copy" }).count(), script ? 1 : 0);
    assert.equal(await page.getByText(/Access ended/).count(), 0);
    assert.deepEqual(errors, []);
  });
