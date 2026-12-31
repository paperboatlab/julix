// Save as pressed while a script's text was still on its way took the script shown before it, under the new one's
// name: onto itself it wrote that text over the script, and a browser downloaded it under that name. Nothing is saved
// as before the script is shown, as nothing runs then (runBeforeRead.test.ts). Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Download, Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { tempDir } from "./helpers.ts";

/** A folder of two scripts (a hub, with `hub`) and Julix on it. */
async function twoScripts({ hub = false } = {}) {
  const tmp = tempDir("julix-early-save-as-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  if (hub) {
    fs.mkdirSync(path.join(ws, ".paperboat"));
    fs.writeFileSync(path.join(ws, ".paperboat", "hub.toml"), 'schema = 3\nname = "Lab"\nid = "h_lab"\n');
  }
  fs.writeFileSync(path.join(ws, "a.jl"), "a = 1\n");
  fs.writeFileSync(path.join(ws, "b.jl"), "b = 2\n");
  const app = await startApp(ws, { tmp });
  return { app, ws, at: (name: string) => path.join(ws, name) };
}
/** a.jl shown, then b.jl picked with its read held back till `answer`. */
async function pickSecond(page: Page) {
  const row = (name: string) => page.getByRole("treeitem", { name: new RegExp(`^${name.replace(".", "\\.")}`) });
  const code = page.locator(".ed .cm-content");
  let answer = () => {};
  const gate = new Promise<void>((go) => {
    answer = go;
  });
  let seen = () => {};
  const asked = new Promise<void>((yes) => {
    seen = yes;
  });
  await page.route(
    (u) => u.pathname === "/api/file" && u.searchParams.get("path") === "b.jl",
    async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      seen();
      await gate;
      await route.continue();
    },
  );
  await row("a.jl").dblclick();
  await code.getByText("a = 1").waitFor();
  await row("b.jl").dblclick();
  await asked;
  return { answer, code };
}

test("Save as in a Paperboat window before the script has come asks and writes nothing; once it shows, its own text", {
  skip,
  timeout: 60_000,
}, async () => {
  const { app, at } = await twoScripts();
  try {
    const page = await app.page({ go: false });
    // the system's Save dialog of a Paperboat window: the name offered, or `pickTo`, and its Replace accepted
    await page.addInitScript(() => {
      const w = window as unknown as { paperboatShell: object; offered: string[]; pickTo: string };
      w.offered = [];
      w.paperboatShell = {
        pickSave: async (name: string) => {
          w.offered.push(name);
          return w.pickTo;
        },
      };
    });
    await page.goto(app.url);
    const offered = () => page.evaluate(() => (window as unknown as { offered: string[] }).offered);
    const pickTo = (to: string) =>
      page.evaluate((to) => {
        (window as unknown as { pickTo: string }).pickTo = to;
      }, to);
    await pickTo(at("b.jl"));
    const { answer, code } = await pickSecond(page);
    await page.keyboard.press("Control+S"); // Save has nothing typed to write
    await page.keyboard.press("Control+Shift+S");
    await page.waitForTimeout(800); // a dialog answered and its text written would be there by now
    assert.deepEqual(await offered(), [], "no dialog");
    assert.equal(fs.readFileSync(at("b.jl"), "utf8"), "b = 2\n", "b.jl keeps its own text");
    answer();
    await code.getByText("b = 2").waitFor();
    await pickTo(at("copy.jl"));
    await page.keyboard.press("Control+Shift+S");
    await code.getByText("b = 2").waitFor();
    await page.getByRole("tab", { name: /copy\.jl/ }).waitFor();
    assert.equal(fs.readFileSync(at("copy.jl"), "utf8"), "b = 2\n");
    assert.deepEqual(await offered(), ["b.jl"]);
    assert.equal(fs.readFileSync(at("b.jl"), "utf8"), "b = 2\n");
    assert.equal(fs.readFileSync(at("a.jl"), "utf8"), "a = 1\n");
  } finally {
    await app.close();
  }
});

test("Save as in a hub before the script has come opens no picker; once it shows, the picker saves its text", {
  skip,
  timeout: 60_000,
}, async () => {
  const { app, at } = await twoScripts({ hub: true });
  try {
    const page = await app.page();
    const picker = page.getByRole("dialog").filter({ hasText: "b.jl" });
    const { answer, code } = await pickSecond(page);
    await page.keyboard.press("Control+Shift+S");
    await page.waitForTimeout(800); // the picker would be up by now
    assert.equal(await page.getByRole("dialog").count(), 0, "no picker");
    answer();
    await code.getByText("b = 2").waitFor();
    await page.keyboard.press("Control+Shift+S");
    await picker.getByRole("textbox").last().press("Enter"); // the name offered: b-v2.jl
    await page.getByRole("tab", { name: /b-v2\.jl/ }).waitFor();
    assert.equal(fs.readFileSync(at("b-v2.jl"), "utf8"), "b = 2\n");
    assert.equal(fs.readFileSync(at("b.jl"), "utf8"), "b = 2\n");
  } finally {
    await app.close();
  }
});

test("Save as in a browser before the script has come downloads nothing; once it shows, its own text", {
  skip,
  timeout: 60_000,
}, async () => {
  const { app } = await twoScripts();
  try {
    const page = await app.page({ acceptDownloads: true });
    const downloads: Download[] = [];
    page.on("download", (d) => downloads.push(d));
    const { answer, code } = await pickSecond(page);
    await page.keyboard.press("Control+Shift+S");
    await page.waitForTimeout(800); // a download would have started by now
    assert.equal(downloads.length, 0, "nothing is downloaded");
    answer();
    await code.getByText("b = 2").waitFor();
    const got = page.waitForEvent("download");
    await page.keyboard.press("Control+Shift+S");
    const d = await got;
    assert.equal(d.suggestedFilename(), "b.jl");
    assert.equal(fs.readFileSync(await d.path(), "utf8"), "b = 2\n");
  } finally {
    await app.close();
  }
});
