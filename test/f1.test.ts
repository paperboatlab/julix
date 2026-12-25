// F1 in the page (paperboat-ui docs/export.md): the docs window, on the docs the build made of docs/ (dist/docs). With
// the focus in a panel or a dialog it comes to that one's page and heading, and with nothing that has one it shows or
// hides; in the script's text and the console line it opens Help with Julia's docs, as before. A message's Learn more,
// Help › Julix docs and Ctrl K's pages of the guide open it too. It never goes to a website: no new window opens and
// nothing is asked of another host. Needs the built page (npm run build) and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { hearServer, layoutStill, plotted } from "./figurePage.ts";
import { tempDir, quietCli } from "./helpers.ts";

const exported = (file: string) =>
  JSON.parse(fs.readFileSync(new URL(`../dist/docs/reader/${file}`, import.meta.url), "utf8"));
/** Where the docs window stands for a help id: the page and heading the build's export gives it. */
const place = (id: string) => {
  const at = exported("help.json").help[id] as string | undefined;
  assert.ok(at, `the export documents ${id}`);
  const [page, heading] = at.split("#");
  return `/docs/${page}.html${heading ? `#${heading}` : ""}`;
};
/** The page the docs open on. */
const startPage = () => {
  const c = exported("contents.json");
  return `/docs/${c.start || c.contents.root.id}.html`;
};

/** Waits until the docs window is open at `where`, its page loaded and in the app's colours. */
const stands = (page: Page, where: string) =>
  page
    .waitForFunction((where) => {
      const w = document.querySelector(".pb-docs-window"),
        f = w?.querySelector<HTMLIFrameElement>(".pb-docs-frame");
      if (!w || w.classList.contains("closed") || !f?.contentDocument?.getElementById("pb-app-look")) return false;
      return f.contentWindow!.location.pathname + f.contentWindow!.location.hash === where;
    }, where)
    .catch(async (e) => {
      const at = await page.evaluate(
        () => document.querySelector<HTMLIFrameElement>(".pb-docs-frame")?.contentWindow?.location.href,
      );
      throw new Error(`the docs window at ${where}; its frame is at ${at}\n${e.message}`);
    });
const closed = (page: Page) => page.locator(".pb-docs-window.closed").waitFor({ state: "attached" });
/** F1 with the keys in the window's own page, where its opening put them: it closes. */
const shut = async (page: Page) => {
  await page.keyboard.press("F1");
  await closed(page);
};

test("F1: the docs window at the focused panel or dialog's page; Learn more, the Help menu and Ctrl K", {
  skip,
  timeout: 150_000,
}, async () => {
  const tmp = tempDir("julix-f1-");
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "pump.jl"), "pump_rate = 42\n");
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const context = await app.browser.newContext();
    const asked: string[] = [];
    context.on("request", (r) => asked.push(r.url()));
    const page = await context.newPage();
    // a new window would be a website: what asks for one is written down
    await page.addInitScript(() => {
      (window as any).opened = [];
      window.open = ((u: string) => {
        (window as any).opened.push(String(u));
        return null;
      }) as typeof window.open;
    });
    await hearServer(page);
    await page.goto(app.url);
    const pump = page.getByRole("treeitem", { name: /pump\.jl/ });
    await pump.waitFor();

    // no Help or Docs key in the bar; F1 with nothing focused shows the docs' first page, and hides it
    assert.equal(await page.getByRole("button", { name: /^(Help|Docs)$/ }).count(), 0, "no key for the docs");
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true, "nothing has the focus");
    await page.keyboard.press("F1");
    await stands(page, startPage());
    await shut(page);

    // the Files panel
    await pump.focus();
    await page.keyboard.press("F1");
    await stands(page, place("julix.panel.files"));
    await shut(page);

    // a figure, clicked: a run that plotted (the server's news, no Julia)
    await plotted(page, ws, "r1", 1, "pump.jl");
    await page.locator(".panel.figp:not(.away)").waitFor();
    await layoutStill(page, ".panel.figp");
    await page.locator(".figp .screen img").click();
    await page.keyboard.press("F1");
    await stands(page, place("julix.panel.figure"));
    await shut(page);

    // a dialog: Settings (Ctrl ,), over the panel that had the focus; closing the docs gives the dialog its keys back
    await page.keyboard.press("ControlOrMeta+Comma");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.waitFor();
    await settings.locator("button").first().focus();
    await page.keyboard.press("F1");
    await stands(page, place("julix.dialog.settings"));
    await shut(page);
    // Settings › Shortcuts says what F1 does, in both places
    await settings.getByRole("button", { name: "Shortcuts" }).click();
    const f1Row = page.locator(".key-row", { has: page.locator("kbd", { hasText: /^F1$/ }) });
    assert.match(
      await f1Row.innerText(),
      /In the script or the REPL line: Julia's docs\.[\s\S]*On a panel or dialog: its page in the Interface reference/,
    );
    await page.keyboard.press("Escape");
    await settings.waitFor({ state: "detached" });

    // Ctrl K, whose box is no kit Dialog; its row of a page of the guide opens the window at that page
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.locator(".search-box input");
    await box.waitFor();
    await page.keyboard.press("F1");
    await stands(page, place("julix.dialog.search"));
    await shut(page);
    await box.fill("troubleshooting");
    await page.getByRole("option", { name: /^Troubleshooting/ }).click();
    await stands(page, "/docs/troubleshooting.html");
    await shut(page);

    // Help › Julix docs: the window where it was left
    await page.getByRole("menubar").getByRole("menuitem", { name: "Help", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Julix docs/ }).click();
    await stands(page, "/docs/troubleshooting.html");
    await shut(page);

    // the script's text keeps F1 for Julia's docs: Help, and no docs window
    await pump.click();
    await page.locator(".cm-content", { hasText: "pump_rate" }).click();
    await page.keyboard.press("F1");
    const help = page.getByRole("dialog", { name: "Help" });
    await help.waitFor();
    await closed(page);
    await page.keyboard.press("Escape");
    await help.waitFor({ state: "detached" });
    // so does the console line, as the script's text (the PM, julix#175): Help, not the REPL's page
    await page.getByRole("textbox", { name: "Julia expression" }).focus();
    await page.keyboard.press("F1");
    await help.waitFor();
    await closed(page);
    // and in Help, F1 is Help's own page of the docs
    await help.locator("input").first().focus();
    await page.keyboard.press("F1");
    await stands(page, place("julix.dialog.help"));
    await shut(page);
    await page.keyboard.press("Escape");
    await help.waitFor({ state: "detached" });
    // Help › Julia's docs is that same Help
    await page.getByRole("menubar").getByRole("menuitem", { name: "Help", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Julia's docs/ }).click();
    await help.waitFor();
    await page.keyboard.press("Escape");
    await help.waitFor({ state: "detached" });

    // an AskDialog (Rename, F2 in Files), and a refusal from the server: its toast's Learn more is its message's page
    await pump.focus();
    await page.keyboard.press("F2");
    const ask = page.getByRole("dialog", { name: "Rename" });
    await ask.waitFor();
    await ask.locator("input").focus();
    await page.keyboard.press("F1");
    await stands(page, place("julix.dialog.rename"));
    await shut(page);
    await ask.locator("input").fill("../outside.jl");
    await page.keyboard.press("Enter");
    await page.locator(".toast", { hasText: "outside the folder" }).locator("button.toast-more").click();
    await stands(page, place("julix.msg.outside-folder"));
    await shut(page);

    // a kit toast (Files' undo history: the rename) has Learn more too; the kit's messages are Paperboat's guide's,
    // so the window shows the docs' first page
    if (await ask.isVisible()) await page.keyboard.press("Escape");
    await pump.focus();
    await page.keyboard.press("F2");
    await ask.waitFor();
    await ask.locator("input").fill("pumps.jl");
    await page.keyboard.press("Enter");
    await page.locator(".toast", { hasText: "Renamed pump.jl to pumps.jl" }).locator("button.toast-more").click();
    await stands(page, startPage());
    await shut(page);

    // after a reload F1 opens it again, at the part's page
    await page.reload();
    await page.getByRole("treeitem", { name: /pumps\.jl/ }).focus();
    await page.keyboard.press("F1");
    await stands(page, place("julix.panel.files"));
    await shut(page);

    // another window has its own: the first one's stays closed
    const second = await context.newPage();
    await second.goto(app.url);
    await second.getByRole("treeitem", { name: /pumps\.jl/ }).focus();
    await second.keyboard.press("F1");
    await stands(second, place("julix.panel.files"));
    await closed(page);
    await second.close();

    // a phone's width: the window covers the app's window under its bar
    const phone = await context.newPage();
    await phone.setViewportSize({ width: 390, height: 760 });
    await phone.goto(app.url);
    await phone.locator(".panel.ed").waitFor();
    await phone.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await phone.keyboard.press("F1");
    await stands(phone, startPage());
    await phone.locator(".pb-docs-window.narrow:not(.closed)").waitFor();
    const at = await phone.locator(".pb-docs-window").boundingBox();
    assert.ok(at && at.x >= 0 && at.x + at.width <= 390 && at.width > 340, `it fits: ${JSON.stringify(at)}`);
    await shut(phone);
    await phone.close();

    assert.deepEqual(await page.evaluate(() => (window as any).opened), [], "no new window");
    const origin = new URL(app.url).origin;
    assert.deepEqual(
      asked.filter((u) => !u.startsWith(`${origin}/`) && !u.startsWith("data:") && !u.startsWith("blob:")),
      [],
      "nothing from another host",
    );

    // a docs page that isn't there is a 404, never the app's page
    const missing = await context.request.get(new URL("docs/no-such-page.html", app.url).href);
    assert.equal(missing.status(), 404);
    assert.doesNotMatch(await missing.text(), /<div id="root">/);

    // a copy without docs (a build that made none): it says how to make them, with the keyboard shortcuts under it
    const bare = await context.newPage();
    await bare.route("**/docs/**", (r) => r.fulfill({ status: 404 }));
    await bare.goto(app.url);
    await bare.getByRole("treeitem", { name: /pumps\.jl/ }).waitFor();
    await bare.keyboard.press("F1");
    const docs = bare.locator(".pb-docs-window");
    await docs.getByRole("alert").waitFor();
    assert.match(await docs.getByRole("alert").innerText(), /This copy has no docs\.\s*Make them with npm run build\./);
    await docs.getByRole("button", { name: "Keyboard shortcuts" }).click();
    await bare.getByRole("dialog", { name: "Settings" }).locator(".key-row").first().waitFor();
    await closed(bare);
  } finally {
    await app.close();
  }
});
