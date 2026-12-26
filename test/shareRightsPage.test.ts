// A shared hub's pages when the host changes a person's right while they are open: they come back by themselves with
// the new right, and what was typed stays, also what hadn't gone out. Paperboat ends that person's connections as it
// changes the right; the test does that to the server's sockets. paperboatd and Julia are stand-ins (daemon.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import type net from "node:net";
import path from "node:path";
import { test } from "node:test";
import type { BrowserContext, Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { setEnv, tempDir } from "./helpers.ts";
import { listening, portOf } from "./server.ts";

test("a right taken away and given back while the page is open: it follows by itself and keeps what was typed", {
  skip,
}, async (t) => {
  const tmp = tempDir("julix-rights-page-"),
    root = path.join(tmp, "hub"),
    home = path.join(tmp, "share");
  fs.mkdirSync(root);
  fs.mkdirSync(home);
  const folder = new Folder(root, { hub: true });
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  folder.create("swing.jl", "x = 1\n");
  const d = await daemon(tmp);
  fs.symlinkSync(d.sock, path.join(tmp, "control.sock"));
  const restore = setEnv({
    PAPERBOAT_RUNTIME_DIR: tmp,
    PAPERBOAT_HOME: path.join(tmp, "home"),
    XDG_CONFIG_HOME: path.join(tmp, "config"),
  });
  const control = new Control();
  const people = new Map<string, Access>(
    ["ada", "bo"].map((id, i) => [id, { session: `session-${id}`, actor: id, name: id, color: i + 1, execute: true }]),
  );
  const who = (cookie = "") => cookie.replace("who=", "");
  const shared = serveShared(folder, (req) => people.get(who(req.headers.cookie)), control, home);
  const sockets = new Map<string, Set<net.Socket>>();
  shared.server.prependListener("request", (req) => {
    const id = who(req.headers.cookie);
    sockets.set(id, (sockets.get(id) ?? new Set()).add(req.socket));
  });
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}/`;
  const browser = await launch();
  t.after(async () => {
    await browser.close();
    shared.close();
    control.close();
    d.close();
    restore();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  const errors: string[] = [];
  async function context(id: string) {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 700 } });
    await ctx.addCookies([{ name: "who", value: id, url, httpOnly: true }]);
    return ctx;
  }
  async function window(ctx: BrowserContext) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=swing.jl`);
    await page.locator(".cm-content").waitFor();
    // gone with a reload
    await page.evaluate(() => Object.assign(globalThis, { asOpened: true }));
    return page;
  }
  const bos = await context("bo");
  const ada = await window(await context("ada")),
    bo = await window(bos),
    second = await window(bos);
  const line = (page: Page) => page.getByLabel("Julia expression");
  const said = (page: Page, text: string) => page.locator(".cons .clines").getByText(text).first().waitFor();
  const workspace = (page: Page) => page.getByRole("separator", { name: "Workspace width" });
  const inScript = (page: Page, text: string) => page.locator(".cm-line").getByText(text).waitFor();
  async function run(page: Page, code: string) {
    await line(page).fill(code);
    await line(page).press("Enter");
  }
  /** Types at the end of the script while nothing of theirs gets through, then has the host change their right. */
  async function typeAndChange(execute: boolean, text: string) {
    await bos.setOffline(true);
    await bo.locator(".cm-content").focus();
    await bo.keyboard.press("ControlOrMeta+End");
    await bo.keyboard.insertText(`${text}\n`);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(await ada.locator(".cm-line").getByText(text).count(), 0, "it went out");
    people.get("bo")!.execute = execute;
    for (const socket of sockets.get("bo")!) socket.destroy();
    sockets.delete("bo");
    await bos.setOffline(false);
  }

  const figure = (page: Page) => page.locator(".figp:not(.away)");

  let release = () => {};
  d.on.eval = (code: string, cell: string) => {
    if (cell.startsWith("julix:")) return;
    // a run that goes on until the test ends it
    if (code.includes("holdit")) {
      return new Promise<Record<string, string>>((done) => {
        release = () => done({});
      });
    }
    if (!code.includes("plotit")) return;
    return {
      "image/png": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpBbwAAAABJRU5ErkJggg==",
    };
  };
  await run(ada, "first = 1");
  await said(bo, "first = 1");
  await run(bo, "plotit");
  for (const page of [bo, second]) await figure(page).locator("img").waitFor();
  await line(bo).fill("rest = 1");
  // a question about another's run, open in their other window as the right goes
  await run(ada, "holdit");
  await said(second, "holdit");
  await second.getByRole("menubar").getByRole("menuitem", { name: "Kernel", exact: true }).click();
  await second.getByRole("menuitem", { name: "Interrupt" }).click();
  const asked = second.getByRole("dialog").getByText("ada is running a REPL line. Stop it?");
  await asked.waitFor();

  await typeAndChange(false, "# typed while away");
  for (const page of [bo, second]) {
    await said(page, "The host hasn't let you run code in this hub. Ask the host to allow it.");
    assert.ok(await line(page).isDisabled());
    assert.equal((await page.locator(".cons .notch-peek").innerText()).trim(), "Edit only");
    assert.equal(await workspace(page).count(), 0);
    assert.equal(await figure(page).count(), 0, "the Figure pane stayed");
    // none of the session stays on their page
    assert.equal(await page.locator(".cons .clines").getByText("first = 1").count(), 0);
  }
  assert.equal(await asked.count(), 0, "the question stayed");
  release();
  assert.equal(await line(bo).inputValue(), "rest = 1");
  await inScript(ada, "# typed while away");
  await run(ada, "meanwhile = 2");
  await said(ada, "meanwhile = 2");

  await typeAndChange(true, "# and again");
  for (const page of [bo, second]) {
    await said(page, "meanwhile = 2");
    await said(page, "first = 1");
    await workspace(page).waitFor();
    await figure(page).locator("img").waitFor();
    assert.ok(await line(page).isEnabled());
  }
  await inScript(ada, "# and again");
  // the line they had typed is still there, and runs now
  assert.equal(await line(bo).inputValue(), "rest = 1");
  await line(bo).press("Enter");
  await said(ada, "rest = 1");

  for (const page of [ada, bo, second]) assert.ok(await page.evaluate(() => "asOpened" in globalThis), "reloaded");
  assert.ok(await line(ada).isEnabled());
  await workspace(ada).waitFor();
  assert.equal(folder.read("swing.jl"), "x = 1\n# typed while away\n# and again\n");
  assert.deepEqual(errors, []);
});
