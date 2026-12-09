// A window and the server it was opened from (QA of paperboat 0.5.0, Julix N1): each connection to /events starts with
// who the server is ({type: "server", id}, the kit's ServerHello), a new id each time a server starts. A window whose
// stream reconnects to another id (its session stopped, then another took the port) says so (the kit's ServerGone)
// instead of carrying on with the old folder.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";

async function hello(base: string): Promise<unknown> {
  const stop = new AbortController(),
    late = setTimeout(() => stop.abort(), 5000); // a server that says nothing
  try {
    const r = await fetch(`${base}/events`, { signal: stop.signal });
    const reader = r.body!.getReader(),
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
  const one = serve(null, 0).server,
    two = serve(null, 0).server;
  try {
    await Promise.all([one, two].map((s) => new Promise((r) => s.once("listening", r))));
    const at = (s: typeof one) => `http://127.0.0.1:${(s.address() as { port: number }).port}`;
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
  const main = fs.readFileSync(new URL("../server/main.ts", import.meta.url), "utf8");
  assert.match(main, /reveal\(d\)/);
  assert.doesNotMatch(main, /xdg-open/);
});

const chrome = [
  process.env.CHROME,
  "/usr/bin/google-chrome",
  "/usr/lib64/chromium-browser/chromium-browser",
  "/usr/lib/chromium/chromium",
  "/usr/bin/chromium",
].find((p) => p && fs.existsSync(p));
const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));
const skip =
  process.platform !== "linux"
    ? "Linux only"
    : !built
      ? "no dist/ (npm run build)"
      : !chrome && "no Chrome (set CHROME)";

test('in the page: behind "Julix stopped" no command runs, nothing is written in the new server\'s folder (QA K1)', {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-gone-")));
  const jx = path.join(tmp, "jx"),
    jx2 = path.join(tmp, "jx2"),
    bin = path.join(tmp, "paperboat");
  fs.mkdirSync(jx);
  fs.mkdirSync(jx2);
  fs.writeFileSync(path.join(jx, "plot.jl"), "x = 1\n");
  fs.writeFileSync(path.join(jx2, "other.jl"), "y = 2\n");
  fs.writeFileSync(bin, "#!/bin/sh\necho '[]'\n", { mode: 0o755 });
  const env = {
    PAPERBOAT_HOME: process.env.PAPERBOAT_HOME,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME,
    PAPERBOAT_BIN: process.env.PAPERBOAT_BIN,
  };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  process.env.XDG_CONFIG_HOME = path.join(tmp, "config");
  process.env.PAPERBOAT_BIN = bin;
  const one = serve(jx, 0, new Control(path.join(tmp, "one.sock"), false)).server;
  await new Promise((r) => one.once("listening", r));
  const port = (one.address() as { port: number }).port;
  let two: typeof one | undefined;
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.getByRole("treeitem", { name: /plot\.jl/ }).click();
    await page.locator(".cm-content").waitFor();
    await page.locator(".cm-content").click();
    const closed = new Promise((r) => one.close(r)); // its session stopped
    one.closeAllConnections();
    await closed;
    two = serve(jx2, port, new Control(path.join(tmp, "two.sock"), false)).server; // another takes the port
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
    await browser.close();
    one.closeAllConnections();
    if (two) {
      two.close();
      two.closeAllConnections();
    }
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
