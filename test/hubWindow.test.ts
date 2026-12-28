// The hubs' window. In a Paperboat window the Launcher draws it: the hub's key and Connect to a hub… ask for it, and the
// Launcher asks this page before it takes the window elsewhere. In a browser the page draws it, with this hub only.
// Needs the built page (npm run build) and a Chrome (set CHROME).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { fakeCli, tempDir } from "./helpers.ts";

/** A Paperboat window whose Launcher draws the Hubs window: what the page asks of it is kept in `window.launcher`. */
const LAUNCHER = `window.launcher = { shown: [] };
window.paperboatWindow = { platform: "linux", minimize() {}, toggleMaximize() {}, close() {}, setZoom() {},
  onMaximized(fn) { fn(false); return () => {}; },
  showHubs(folder) { window.launcher.shown.push(folder ?? null); },
  onLeave(ask) { window.launcher.leave = ask; return () => {}; },
  onCloseHub(run) { window.launcher.closeHub = run; return () => {}; } };`;
type Launcher = { shown: (string | null)[]; leave: (go: () => void) => void; closeHub: () => void };
const launcher = <T>(page: Page, f: (l: Launcher) => T) =>
  page.evaluate(`(${f})(window.launcher)`) as Promise<Awaited<T>>;

/** A hub, alpha, with a run.jl, and a paperboat that lists it. */
function oneHub() {
  const tmp = tempDir("julix-hubwindow-");
  const hub = path.join(tmp, "alpha");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h_alpha"\nname = "alpha"\nschema = 3\n');
  fs.writeFileSync(path.join(hub, "run.jl"), "x = 1\n");
  const listed = JSON.stringify([{ id: "h_alpha", name: "alpha", path: hub, shown: hub, place: "local" }]);
  const bin = fakeCli(
    path.join(tmp, "paperboat"),
    `#!/usr/bin/env node
const [, , a, b] = process.argv;
console.log(a === "settings" ? "{}" : a === "hub" && b === "list" ? ${JSON.stringify(listed)} : "[]");
`,
  );
  return { tmp, hub, bin };
}

test("in a Paperboat window the Launcher's Hubs window opens, and asks about unsaved work before it moves this one", {
  skip,
  timeout: 120_000,
}, async () => {
  const { tmp, hub, bin } = oneHub();
  const app = await startApp(hub, { tmp, bin });
  try {
    const context = await app.browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(LAUNCHER);
    const page = await context.newPage();
    await page.goto(`${app.url}?open=run.jl`);
    await page.locator(".cm-content").getByText("x = 1").waitFor();
    // the hub's key asks for the Launcher's window, on this window's hub; the page draws nothing of its own
    await page.getByRole("button", { name: "Hub: alpha · switch or close" }).click();
    assert.deepEqual(await launcher(page, (l) => l.shown), [hub]);
    assert.equal((await page.getByRole("menu").count()) + (await page.getByRole("dialog").count()), 0);

    // typed, and its save doesn't arrive: asked about before the Launcher goes on
    await page.route(/\/api\/file\?/, async (route) => {
      if (route.request().method() !== "PUT") await route.continue();
    });
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.type("# mine");
    await launcher(page, (l) => l.leave(() => Object.assign(window, { gone: true })));
    const asked = page.getByRole("dialog", { name: "Save changes to run.jl?" });
    await asked.waitFor();
    assert.equal(await page.evaluate(() => "gone" in window), false);
    await asked.getByRole("button", { name: "Don't save" }).click();
    await page.waitForFunction(() => "gone" in window);

    // Close hub chosen there is Julix's own; its Start page asks for the window with no folder
    await launcher(page, (l) => l.closeHub());
    await page.getByRole("button", { name: "Connect to a hub…" }).click();
    assert.deepEqual(await launcher(page, (l) => l.shown), [null]);
    assert.equal(fs.readFileSync(path.join(hub, "run.jl"), "utf8"), "x = 1\n");
  } finally {
    await app.close();
  }
});

test("what was saved or let go there is not asked about again by the browser as the window goes", {
  skip,
  timeout: 120_000,
}, async () => {
  const { tmp, hub, bin } = oneHub();
  const app = await startApp(hub, { tmp, bin });
  try {
    const context = await app.browser.newContext({ viewport: { width: 1400, height: 900 } });
    await context.addInitScript(LAUNCHER);
    const page = await context.newPage();
    await page.goto(`${app.url}?open=run.jl`);
    await page.locator(".cm-content").getByText("x = 1").waitFor();
    const asks = () => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
    for (const answer of ["Don't save", "Save"]) {
      // the save is held back, so that there is something to ask about
      let release = () => {};
      const held = new Promise<void>((done) => {
        release = done;
      });
      await page.route(/\/api\/file\?/, async (route) => {
        if (route.request().method() === "PUT") await held;
        await route.continue();
      });
      await page.locator(".cm-content").click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type("# mine");
      assert.equal(await asks(), true);
      await page.evaluate("delete window.asked");
      // what the Launcher does before it takes the window elsewhere: the page it goes to hears beforeunload first
      await launcher(page, (l) =>
        l.leave(() =>
          Object.assign(window, { asked: !window.dispatchEvent(new Event("beforeunload", { cancelable: true })) }),
        ),
      );
      const asked = page.getByRole("dialog", { name: "Save changes to run.jl?" });
      await asked.getByRole("button", { name: answer, exact: true }).click();
      release();
      await page.waitForFunction(() => "asked" in window);
      assert.equal(await page.evaluate("window.asked"), false, answer);
      await page.unroute(/\/api\/file\?/);
    }
  } finally {
    await app.close();
  }
});

test("in a browser the hub's key opens the page's own window, with this hub only, and nothing offers another", {
  skip,
  timeout: 120_000,
}, async () => {
  const { tmp, hub, bin } = oneHub();
  const app = await startApp(hub, { tmp, bin });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 900 } });
    await page.locator(".ws-menu-key").waitFor();
    const file = async () => {
      await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
      await page.getByRole("menuitem", { name: /^Open recent/ }).waitFor();
      const items = await page.getByRole("menuitem").allInnerTexts();
      await page.keyboard.press("Escape");
      return items.join("\n");
    };
    assert.doesNotMatch(await file(), /Connect to a hub|New hub/);
    await page.getByRole("button", { name: "Hub: alpha · close" }).click();
    const win = page.getByRole("dialog", { name: "Hub" });
    assert.equal(await win.locator(".detail-name").textContent(), "alpha");
    await win.getByRole("button", { name: "Close hub" }).click();
    await page.getByRole("button", { name: "Open folder…" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Connect to a hub…" }).count(), 0);
  } finally {
    await app.close();
  }
});
