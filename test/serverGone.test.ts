// A window and the server it was opened from (QA of paperboat 0.5.0, Julix N1): each connection to /events starts with
// who the server is ({type: "server", id}, the kit's ServerHello), a new id each time a server starts. A window whose
// stream reconnects to another id (its session stopped, then another took the port) says so (the kit's ServerGone)
// instead of carrying on with the old folder.
import type { Duplex } from "node:stream";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { skip, portOf, startApp } from "./browser.ts";
import { tempDir, fakeCli } from "./helpers.ts";
import { openStream } from "./stream.ts";

async function hello(base: string): Promise<unknown> {
  const stop = new AbortController(),
    late = setTimeout(() => stop.abort(), 5000); // a server that says nothing
  try {
    const r = await openStream(`${base}/events`, { signal: stop.signal });
    const reader = r.body.getReader(),
      dec = new TextDecoder();
    let text = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return undefined;
      text += dec.decode(value);
      const m = text.match(/^data: (.*)$/m);
      if (m) return JSON.parse(m[1]);
    }
  } catch {
    return undefined;
  } finally {
    clearTimeout(late);
    stop.abort();
  }
}

test("/events says first which server it is: the same on a reconnect, another for another server", {
  skip: process.platform === "win32",
}, async () => {
  const one = serve(null, { port: 0 }).server,
    two = serve(null, { port: 0 }).server;
  try {
    await Promise.all([one, two].map((s) => new Promise((r) => s.once("listening", r))));
    const at = (s: typeof one) => `http://127.0.0.1:${portOf(s)}`;
    const a = (await hello(at(one))) as { type: string; id: string };
    assert.equal(a.type, "server");
    assert.equal(typeof a.id, "string");
    assert.deepEqual(await hello(at(one)), a);
    assert.notEqual(((await hello(at(two))) as { id: string }).id, a.id);
  } finally {
    one.close();
    two.close();
  }
});

test("the page says when its server is another (the kit's ServerGone)", () => {
  assert.match(fs.readFileSync(new URL("../client/App.tsx", import.meta.url), "utf8"), /<ServerGone app="Julix" \/>/);
});

test("a folder is shown in the file manager by the kit's reveal, without the session's tag (paperboat's S1)", () => {
  const routes = fs.readFileSync(new URL("../server/routes/fileRoutes.ts", import.meta.url), "utf8");
  assert.match(routes, /reveal\(d\)/);
  // no route opens the file manager itself, wherever it lives
  const server = path.join(import.meta.dirname, "..", "server");
  for (const f of fs.readdirSync(server, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts")))
    assert.doesNotMatch(fs.readFileSync(path.join(server, f), "utf8"), /xdg-open/, f);
});

test('in the page: behind "Julix stopped" no command runs, nothing is written in the new server\'s folder (QA K1)', {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-gone-");
  const jx = path.join(tmp, "jx"),
    jx2 = path.join(tmp, "jx2"),
    bin = path.join(tmp, "paperboat");
  fs.mkdirSync(jx);
  fs.mkdirSync(jx2);
  fs.writeFileSync(path.join(jx, "plot.jl"), "x = 1\n");
  fs.writeFileSync(path.join(jx2, "other.jl"), "y = 2\n");
  fakeCli(bin, "#!/bin/sh\necho '[]'\n");
  const app = await startApp(jx, { tmp, bin, daemon: path.join(tmp, "one.sock") });
  const one = app.server,
    port = portOf(one);
  let two: typeof one | undefined;
  const upgraded = new Set<Duplex>();
  one.on("upgrade", (_, socket) => upgraded.add(socket));
  try {
    const page = await app.page({ viewport: { width: 1280, height: 860 } });
    await page.getByRole("treeitem", { name: /plot\.jl/ }).click();
    await page.locator(".cm-content").waitFor();
    await page.locator(".cm-content").click();
    const closed = new Promise((r) => one.close(r)); // its session stopped
    one.closeAllConnections();
    for (const socket of upgraded) socket.destroy(); // as its process ending does
    await closed;
    two = serve(jx2, { port, control: new Control(path.join(tmp, "two.sock"), false) }).server; // another takes the port
    await new Promise((r) => two!.once("listening", r));
    const card = page.getByRole("dialog", { name: "Julix stopped" });
    await card.waitFor({ timeout: 15_000 });
    await page.keyboard.press("Control+k");
    await page.keyboard.type("notes");
    await page.keyboard.press("Control+n");
    await page.keyboard.type("stale_write");
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(await page.getByRole("dialog").count(), 1, "no search, no New script: the card only");
    assert.equal(
      await page
        .locator(".cm-content")
        .innerText()
        .then((t) => t.includes("stale")),
      false,
      "nothing typed behind it",
    );
    await page.keyboard.press("Enter"); // the card's Reload has the focus: the new server's page, not a new script
    await page.getByRole("treeitem", { name: /other\.jl/ }).waitFor({ timeout: 10_000 });
    assert.deepEqual(
      fs.readdirSync(jx2).filter((f) => !f.startsWith(".")),
      ["other.jl"],
      "nothing written in the new server's folder",
    );
  } finally {
    if (two) {
      two.close();
      two.closeAllConnections();
    }
    await app.close();
  }
});
