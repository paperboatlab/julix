// What is typed right after New script's name went into the script before it, which had the focus again as the dialog
// went, and was saved there (paperboat-ui#1031). It is held till the new script shows and goes into that one: each
// answer of the server is held back here. Needs the built page and a Chrome, as newScriptFocus.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page, Route } from "playwright-core";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip, startApp } from "./browser.ts";
import { quietCli, settingsCli, tempDir } from "./helpers.ts";
import { listening, portOf } from "./server.ts";

const options = { skip, timeout: 90_000 };
const BEFORE = "a = 1\n";

/** A folder of one script and Julix on it, the script open with the cursor at the end of its first line. */
async function open(settings?: Record<string, string>) {
  const tmp = tempDir("julix-newtyping-"),
    ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), BEFORE);
  if (settings) {
    fs.mkdirSync(path.join(tmp, "home"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "home", "settings.json"), JSON.stringify(settings));
    settingsCli(tmp);
  } else quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  const page = await app.page({ viewport: { width: 1400, height: 860 } });
  await page.getByRole("treeitem", { name: /^a\.jl/ }).dblclick();
  await page.locator(".ed .cm-line").first().click();
  if (!settings) await page.keyboard.press("End");
  return { app, page, file: (name: string) => fs.readFileSync(path.join(ws, name), "utf8") };
}
/** Holds back the requests of `method` that `wanted` takes: `asked` once one is there, till `answer`. */
async function held(page: Page, wanted: (u: URL) => boolean, method: string, reply = (r: Route) => r.continue()) {
  let answer = () => {},
    seen = () => {};
  const gate = new Promise<void>((go) => {
      answer = go;
    }),
    asked = new Promise<void>((yes) => {
      seen = yes;
    });
  await page.route(wanted, async (route) => {
    if (route.request().method() !== method) return route.fallback();
    seen();
    await gate;
    await reply(route);
  });
  return { asked, answer };
}
const create = (page: Page, reply?: (r: Route) => Promise<void>) =>
  held(page, (u) => u.pathname === "/api/new", "POST", reply);
const read = (page: Page) =>
  held(page, (u) => u.pathname === "/api/file" && u.searchParams.get("path") === "fresh.jl", "GET");
/** File › New script, named fresh, and Enter. */
async function newScript(page: Page) {
  await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^New script/ }).click();
  const name = page.getByRole("dialog", { name: "New script" }).getByRole("textbox", { name: "Name" });
  await name.fill("fresh");
  await name.press("Enter");
}
const shows = (page: Page, words: string) => page.locator(".ed .cm-content", { hasText: words }).waitFor();
/** Past autosave's pause: what was typed anywhere is on disk by now. */
const saved = (page: Page) => page.waitForTimeout(1500);

test(
  "what is typed after New script's Enter goes into the new script, however late it is made and read",
  options,
  async () => {
    const { app, page, file } = await open();
    try {
      const made = await create(page),
        text = await read(page);
      await newScript(page);
      await made.asked;
      await page.keyboard.type("early = 1");
      await page.keyboard.press("Enter");
      made.answer();
      await text.asked;
      await page.keyboard.type("lateX");
      await page.keyboard.press("Backspace");
      text.answer();
      await shows(page, "early = 1");
      await page.keyboard.type(" on");
      await saved(page);
      // under the comment, which stays the first line
      assert.match(file("fresh.jl"), /^# A Julia script[^\n]*\nearly = 1\nlate on\n/);
      assert.equal(file("a.jl"), BEFORE, "nothing in the script before");
    } finally {
      await app.close();
    }
  },
);

test(
  "a dialog opened while the new script is on its way gets what is typed, and keeps the keys as it comes",
  options,
  async () => {
    const { app, page, file } = await open();
    try {
      const made = await create(page);
      await newScript(page);
      await made.asked;
      await page.keyboard.type("dropped");
      await page.getByRole("button", { name: "New folder", exact: true }).click();
      const name = page.getByRole("dialog", { name: "New folder" }).getByRole("textbox", { name: "Name" });
      await name.waitFor();
      await page.keyboard.type("data");
      assert.equal(await name.inputValue(), "data", "the dialog has what is typed");
      made.answer();
      await shows(page, "First cell");
      await page.waitForTimeout(500);
      await page.keyboard.type("-raw");
      assert.equal(await name.inputValue(), "data-raw", "and keeps the keys");
      await saved(page);
      assert.match(file("fresh.jl"), /^# A Julia script/);
      assert.equal(file("a.jl"), BEFORE);
    } finally {
      await app.close();
    }
  },
);

test(
  "with Vim's keys what is typed meanwhile is dropped: no command of it runs in either script",
  options,
  async () => {
    const { app, page, file } = await open({ "editor.keymap": "vim" });
    try {
      await page.locator(".cm-vim-panel").waitFor();
      const made = await create(page);
      await newScript(page);
      await made.asked;
      await page.keyboard.type("ddiwords");
      made.answer();
      await shows(page, "First cell");
      await saved(page);
      assert.match(file("fresh.jl"), /^# A Julia script/);
      assert.equal(file("a.jl"), BEFORE);
    } finally {
      await app.close();
    }
  },
);

test(
  "a script that isn't made, or another one asked for first: what was typed for it is dropped",
  options,
  async () => {
    const { app, page, file } = await open();
    try {
      const refused = await create(page, (r) =>
        r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"no space left on device"}' }),
      );
      await newScript(page);
      await refused.asked;
      await page.keyboard.type("lost");
      refused.answer();
      await page.locator(".toast", { hasText: "no space left on device" }).waitFor();
      await page.keyboard.type("2");
      await saved(page);
      assert.equal(file("a.jl"), "a = 12\n", "the keyboard works again, and only what was typed since is there");

      await page.unrouteAll();
      const text = await read(page);
      await newScript(page);
      await text.asked;
      await page.keyboard.type("lost");
      await page.getByRole("tab", { name: /^a\.jl/ }).click();
      await shows(page, "a = 12");
      text.answer();
      await page.locator(".ed .cm-line").first().click();
      await page.keyboard.press("End");
      await page.keyboard.type("3");
      await saved(page);
      assert.equal(file("a.jl"), "a = 123\n");
      assert.match(file("fresh.jl"), /^# A Julia script/);
    } finally {
      await app.close();
    }
  },
);

test("New script on a shared hub's page: what is typed meanwhile goes into the new script", options, async (t) => {
  const root = tempDir("julix-newtyping-shared-");
  const folder = new Folder(root, { hub: true });
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  folder.create("a.jl", BEFORE);
  const bo: Access = { session: "session-bo", actor: "bo", name: "Bo", color: 1, execute: false };
  const shared = serveShared(folder, () => bo);
  await listening(shared.server);
  const browser = await launch();
  t.after(async () => {
    await browser.close();
    shared.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(`http://127.0.0.1:${portOf(shared.server)}/?open=a.jl`);
  await shows(page, "a = 1");
  await page.locator(".ed .cm-line").first().click();
  await page.keyboard.press("End");
  // Malachite does a shared hub's file work: its upload, done here by hand
  const made = await held(
    page,
    (u) => u.pathname.endsWith("/malachite/api/upload"),
    "POST",
    async (r) => {
      const p = folder.create("fresh.jl", r.request().postData() ?? "");
      await r.fulfill({ json: { path: p } });
    },
  );
  await newScript(page);
  await made.asked;
  await page.keyboard.type("early = 1 ");
  made.answer();
  await shows(page, "early = 1");
  await saved(page);
  assert.match(fs.readFileSync(path.join(root, "fresh.jl"), "utf8"), /^# A Julia script[^\n]*\nearly = 1 \n/);
  assert.equal(fs.readFileSync(path.join(root, "a.jl"), "utf8"), BEFORE);
});
