// The line over a script that names packages you don't have (client/useScriptNeeds.tsx), in the browser, with a
// stand-in for Paperboat and paperboatd.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip, startApp } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { setEnv, tempDir } from "./helpers.ts";
import { put } from "./hubFiles.ts";
import { standIn } from "./needsStandIn.ts";
import { listening, portOf } from "./server.ts";

const SCRIPT = "using Example, Compat\nimport CSV: File\nusing LinearAlgebra, .Local, Unknown\nx = 1\n";
const WHY =
  "CSV can't be installed: it conflicts with your packages, or can't be resolved; nothing was changed:\n" +
  "Unsatisfiable requirements detected for package CSV";
const MANY = "Aqua BenchmarkTools CSV DataFrames Example Flux GLM HDF5 IJulia JSON Lux ModelingToolkitStandardLibrary";
const GENERAL = ["Extra", "Compat", "LinearAlgebra", ...MANY.split(" ")];
/** A title in the line's head: it stands too in what the kit tells a screen reader. */
const titled = (page: Page, title: string) => page.locator(".needs-head").getByText(title);
const came = (name: string) => ({
  event: "packages.changed",
  kinds: ["julia-package"],
  added: [{ kind: "julia-package", name, version: "1.0.0" }],
});

test("the line says what a script needs, installs one and all, says a refusal, and hides till the script opens again", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-"),
    lab = path.join(tmp, "lab");
  put(lab, "lab.jl", SCRIPT);
  put(lab, "other.jl", "y = 2\n");
  const d = await daemon(tmp);
  let log = "";
  d.on.ps = () => (log ? [{ id: "l1", owner: "cli", mode: "exec", runtime: "julia@1.11.9" }] : []);
  d.on.logs = () => log;
  const app = await startApp(lab, {
    tmp,
    bin: standIn(tmp, { general: GENERAL, fails: { CSV: WHY } }),
    daemon: d.sock,
  });
  const go = (name: string) => fs.writeFileSync(path.join(tmp, `go-${name}`), "");
  try {
    const page = await app.page({ go: false });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${app.url}?open=lab.jl`);
    const line = page.locator(".mid.bay > .needs-line:first-child > .needs-notice");
    const row = (name: string) => line.locator(`[data-need="${name}"]`);
    const says = (text: string) => line.locator(".needs-head").getByText(text).waitFor();
    await says("lab.jl needs 3 packages.");
    await says("It can't run without them.");
    assert.deepEqual(await line.locator("[data-need]").evaluateAll((l) => l.map((e) => e.getAttribute("data-need"))), [
      "Example",
      "Compat",
      "CSV",
    ]);
    assert.match((await row("Example").innerText()).replace(/\s+/g, " "), /Example Julia package isn't installed/);

    // one: how far it is, installed, and its row goes
    await row("Example").getByRole("button", { name: "Install Example" }).click();
    await row("Example").getByText("installing", { exact: true }).waitFor();
    log =
      "  [34da2185] + Compat v4.18.1\n  [aea7be01] + Example v0.5.5\nPrecompiling project...\n   2.0 ms  ✓ Compat\n";
    await row("Example").getByText("installing: compiling 1 of 2").waitFor();
    go("Example");
    await row("Example").getByText("installed", { exact: true }).waitFor();
    log = "";
    await says("lab.jl needs 2 packages.");

    // all: the second waits for the first; a refusal stays on its row, with the whole of it in Details
    await line.getByRole("button", { name: "Install all (2)" }).click();
    await row("CSV").getByText("waits").waitFor();
    await row("Compat").getByText("installing").waitFor();
    assert.equal(await line.getByRole("button", { name: /^Install/ }).count(), 0);
    go("Compat");
    go("CSV");
    await row("CSV")
      .getByText("can't be installed · Unsatisfiable requirements detected for package CSV · nothing was changed")
      .waitFor();
    await says("lab.jl needs 1 package.");
    await says("It can't run without it.");
    await row("CSV").getByRole("button", { name: "Details" }).click();
    const details = page.getByRole("dialog", { name: "CSV can't be installed" });
    await details.getByText("it conflicts with your packages").waitFor();
    await details.getByRole("button", { name: "Close" }).last().click();
    await details.waitFor({ state: "detached" });

    // ×: gone till the script shows again, and then with the refusal still said and its Install key again
    await line.getByRole("button", { name: "Hide until the file opens again" }).click();
    await line.waitFor({ state: "detached" });
    await page.getByRole("treeitem", { name: /other\.jl/ }).click();
    await page.locator(".cm-content").getByText("y = 2").waitFor();
    await line.waitFor({ state: "detached" });
    await page.getByRole("treeitem", { name: /lab\.jl/ }).click();
    await row("CSV")
      .getByText("can't be installed · Unsatisfiable requirements detected for package CSV · nothing was changed")
      .waitFor();
    await row("CSV").getByRole("button", { name: "Install CSV" }).click();
    // tried again, and refused again: with the whole of it in Details as the first time
    await row("CSV").getByRole("button", { name: "Details" }).waitFor();
    assert.deepEqual(fs.readFileSync(path.join(tmp, "adds"), "utf8").trim().split("\n"), [
      "Example",
      "Compat",
      "CSV",
      "CSV",
    ]);

    // a package that comes from elsewhere takes its row, and the line with the last
    const state = path.join(tmp, "state.json");
    const s = JSON.parse(fs.readFileSync(state, "utf8"));
    fs.writeFileSync(state, JSON.stringify({ ...s, installed: [...s.installed, "CSV"] }));
    d.tell(came("CSV"));
    await line.waitFor({ state: "detached" });

    assert.deepEqual(errors, []);
  } finally {
    await app.close();
    d.close();
  }
});

/** What `measure` gives once it gives the same twice in a row, so that nothing is read half way, however slow the
 *  machine: after the side panels' slides have ended, and frames apart, as the line's height is worked out after a
 *  layout (by its ResizeObserver). */
async function settled<T>(page: Page, measure: () => Promise<T>): Promise<T> {
  const still = () =>
    page.evaluate(async () => {
      const frame = () => new Promise((next) => requestAnimationFrame(next));
      await frame();
      const slides = document.getAnimations().filter((a) => a instanceof CSSTransition);
      await Promise.allSettled(slides.map((a) => a.finished));
      await frame();
    });
  await still();
  let last = await measure();
  for (let tries = 0; tries < 100; tries++) {
    await still();
    const now = await measure();
    if (isDeepStrictEqual(now, last)) break;
    last = now;
  }
  return last;
}

/** Where the caret's line stands on screen. */
const caretAt = (page: Page) =>
  page.locator(".cm-content .cm-activeLine").evaluate((l) => l.getBoundingClientRect().top);

test("the line comes up when the caret leaves a using line, or a run starts, and the caret's line stays in place", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-typing-"),
    lab = path.join(tmp, "lab");
  put(lab, "type.jl", "# a\n# b\n# c\n# d\n# e\n# f\ny = 2\n");
  put(lab, "run.jl", "z = 3\n");
  const d = await daemon(tmp);
  const app = await startApp(lab, { tmp, bin: standIn(tmp, { general: GENERAL, slow: ["Extra"] }), daemon: d.sock });
  try {
    const page = await app.page({ go: false });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    let asked = 0;
    page.on("request", (r) => new URL(r.url()).pathname === "/api/needs" && asked++);
    await page.goto(`${app.url}?open=type.jl`);
    await page.locator(".cm-content").getByText("y = 2").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("using Extra", { delay: 30 });
    // past the autosave (700 ms): nothing is looked up while the line is typed
    await page.waitForTimeout(1500);
    assert.equal(asked, 0);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.querySelector(".cm-activeLine")?.textContent);
    const before = await settled(page, () => caretAt(page));
    assert.equal(await page.locator(".needs-notice").count(), 0);
    fs.writeFileSync(path.join(tmp, "go-info-Extra"), "");
    await titled(page, "type.jl needs 1 package.").waitFor();
    const up = await settled(page, () => caretAt(page));
    assert.ok(Math.abs(up - before) <= 2, `${before} → ${up}`);
    // the using line goes: the line does, and the caret's stays where it was
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+End");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("ArrowDown");
    const here = await settled(page, () => caretAt(page));
    await page.locator(".needs-notice").waitFor({ state: "detached" });
    const down = await settled(page, () => caretAt(page));
    assert.ok(Math.abs(down - here) <= 2, `${here} → ${down}`);

    // typed and run at once, on the same line: the run looks it up
    await page.getByRole("treeitem", { name: /run\.jl/ }).click();
    await page.locator(".cm-content").getByText("z = 3").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.insertText("using Compat");
    await page.waitForTimeout(1200);
    assert.equal(await page.locator(".needs-notice").count(), 0);
    await page.keyboard.press("F5");
    await titled(page, "run.jl needs 1 package.").waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
    d.close();
  }
});

test("a using line changed on disk, with as many lines as before, is looked up as when the script opens", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-disk-"),
    lab = path.join(tmp, "lab");
  put(lab, "a.jl", "using Compat\ny = 2\n");
  const d = await daemon(tmp);
  const app = await startApp(lab, { tmp, bin: standIn(tmp, { general: GENERAL }), daemon: d.sock });
  try {
    const page = await app.page({ go: false });
    await page.goto(`${app.url}?open=a.jl`);
    await page.locator('[data-need="Compat"]').waitFor();
    put(lab, "a.jl", "using Extra\ny = 2\n");
    await page.locator('[data-need="Extra"]').waitFor();
    assert.equal(await page.locator("[data-need]").count(), 1);
  } finally {
    await app.close();
    d.close();
  }
});

test("a package that couldn't be asked about is looked up again by itself, and its line comes", {
  skip,
  timeout: 120_000,
}, async (t) => {
  t.mock.method(console, "error", () => {});
  const tmp = tempDir("julix-line-again-"),
    lab = path.join(tmp, "lab");
  put(lab, "a.jl", "using Latecomer\ny = 2\n"); // a name of its own: the server keeps what it was told of others
  const d = await daemon(tmp);
  const bin = standIn(tmp, { general: ["Latecomer"], late: ["Latecomer"] });
  const app = await startApp(lab, { tmp, bin, daemon: d.sock });
  try {
    const page = await app.page({ go: false });
    await page.clock.install();
    let asked = 0;
    page.on("request", (r) => new URL(r.url()).pathname === "/api/needs" && asked++);
    const answered = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/needs");
    await page.goto(`${app.url}?open=a.jl`);
    assert.deepEqual(await (await answered).json(), { missing: [], unknown: true, installs: {} });
    await page.clock.runFor(20_000);
    assert.deepEqual([asked, await page.locator(".needs-notice").count()], [1, 0], "not before half a minute");
    await page.clock.runFor(15_000);
    await titled(page, "a.jl needs 1 package.").waitFor();
    // every name is known: no look comes by itself any more
    await page.clock.runFor(20 * 60_000);
    assert.equal(asked, 2);
  } finally {
    await app.close();
    d.close();
  }
});

test("another script's line stays a moment at most, and × is the script's that it names", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-held-"),
    lab = path.join(tmp, "lab");
  put(lab, "a.jl", "using Compat\nx = 1\n");
  put(lab, "b.jl", "using SecondOne\ny = 2\n");
  put(lab, "c.jl", "using ThirdOne\nz = 3\n");
  const d = await daemon(tmp);
  // names no other test asks of the server, which keeps what the registry said
  const slow = ["SecondOne", "ThirdOne"];
  const bin = standIn(tmp, { general: ["Compat", ...slow], slow });
  const app = await startApp(lab, { tmp, bin, daemon: d.sock });
  const answer = (name: string) => fs.writeFileSync(path.join(tmp, `go-info-${name}`), "");
  try {
    const page = await app.page({ go: false });
    await page.goto(`${app.url}?open=a.jl`);
    await titled(page, "a.jl needs 1 package.").waitFor();
    // × pressed on the line of a.jl as b.jl comes up, before b.jl's own answer
    await page.evaluate(() => {
      new MutationObserver((_, seen) => {
        if (!document.querySelector(".cm-content")?.textContent?.includes("y = 2")) return;
        const x = document.querySelector<HTMLElement>('[aria-label="Hide until the file opens again"]');
        if (!x || !document.querySelector(".needs-head")?.textContent?.includes("a.jl")) return;
        seen.disconnect();
        x.click();
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.getByRole("treeitem", { name: "b.jl" }).click();
    await page.locator(".needs-notice").waitFor({ state: "detached" });
    answer("SecondOne");
    await titled(page, "b.jl needs 1 package.").waitFor();

    // a lookup that takes its time: b.jl's line is gone from c.jl soon after
    await page.getByRole("treeitem", { name: "c.jl" }).click();
    await page.locator(".cm-content").getByText("z = 3").waitFor();
    await page.locator(".needs-notice").waitFor({ state: "detached", timeout: 3000 });
    answer("ThirdOne");
    await titled(page, "c.jl needs 1 package.").waitFor();
  } finally {
    answer("SecondOne");
    answer("ThirdOne");
    await app.close();
    d.close();
  }
});

test("in a long script with a commented using near its end, a step of the caret costs nothing", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-long-"),
    lab = path.join(tmp, "lab");
  const lines = Array.from({ length: 20_000 }, (_, i) => `x${i} = foo(x, "abc $(y)", 'c', 3.0) # c`);
  put(lab, "long.jl", ["using Compat", ...lines, "# using Example", ""].join("\n"));
  const d = await daemon(tmp);
  const app = await startApp(lab, { tmp, bin: standIn(tmp, { general: GENERAL }), daemon: d.sock });
  try {
    const page = await app.page({ go: false });
    await page.goto(`${app.url}?open=long.jl`);
    await titled(page, "long.jl needs 1 package.").waitFor();
    await page.locator(".cm-content").getByText("x3 = foo").click();
    await page.keyboard.press("ArrowDown"); // the text's first reading
    await page.waitForTimeout(1000);
    // twenty steps, timed in the page: one that reads the whole script again takes a tenth of a second by itself
    const ms = await page.locator(".cm-content").evaluate((el) => {
      const from = performance.now();
      const down = { key: "ArrowDown", keyCode: 40, bubbles: true, cancelable: true };
      for (let i = 0; i < 20; i++) el.dispatchEvent(new KeyboardEvent("keydown", down));
      return performance.now() - from;
    });
    assert.equal(
      await page
        .locator(".cm-content .cm-activeLine")
        .innerText()
        .then((t) => t.slice(0, 5)),
      "x24 =",
    );
    assert.ok(ms < 700, `20 steps took ${Math.round(ms)} ms`);
  } finally {
    await app.close();
    d.close();
  }
});

test("many packages scroll under a third of the panel, and from one script to another the line stays", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-many-"),
    lab = path.join(tmp, "lab");
  put(lab, "many.jl", `using ${MANY.split(" ").join(", ")}\nx = 1\n`);
  put(lab, "two.jl", "using Compat, Example\ny = 2\n");
  const d = await daemon(tmp);
  const app = await startApp(lab, { tmp, bin: standIn(tmp, { general: GENERAL }), daemon: d.sock });
  try {
    const page = await app.page({ go: false, viewport: { width: 1280, height: 760 } });
    await page.goto(`${app.url}?open=many.jl`);
    await titled(page, "many.jl needs 12 packages.").waitFor();
    const size = () =>
      page.evaluate(() => {
        const notice = document.querySelector<HTMLElement>(".needs-notice") as HTMLElement;
        const row = notice.querySelector<HTMLElement>(".needs-row") as HTMLElement;
        const height = (s: string) => (document.querySelector(s) as HTMLElement).offsetHeight;
        return {
          rows: (notice.clientHeight - height(".needs-head")) / row.offsetHeight,
          scrolls: notice.scrollHeight > notice.clientHeight,
          third: (height(".mid > .top") + height(".mid > .needs-line")) / 3,
          notice: notice.offsetHeight,
          editor: height(".ed .cm-editor"),
          list: height(".needs-rows"),
        };
      });
    // two or three rows here, and the rest by scrolling
    const mid = await settled(page, size);
    assert.ok(mid.rows >= 1.9 && mid.rows < 3.9 && mid.scrolls, JSON.stringify(mid));
    assert.ok(mid.notice <= mid.third + 1 && mid.editor > mid.notice, JSON.stringify(mid));
    // the head with Install all stays in view over the last row
    await page.locator('[data-need="ModelingToolkitStandardLibrary"]').scrollIntoViewIfNeeded();
    const [head, notice] = await Promise.all(
      [".needs-head", ".needs-notice"].map((s) => page.locator(s).boundingBox()),
    );
    assert.ok(Math.abs((head?.y ?? 0) - (notice?.y ?? 0)) <= 2, JSON.stringify([head, notice]));
    // back up by the keys: none stands under the head
    await page.getByRole("button", { name: "Install ModelingToolkitStandardLibrary" }).focus();
    for (let i = 1; i < 12; i++) {
      await page.keyboard.press("Shift+Tab");
      const at = await page.evaluate(() => {
        const key = document.activeElement as HTMLElement;
        const head = document.querySelector(".needs-head") as HTMLElement;
        const under = key.getBoundingClientRect().top - head.getBoundingClientRect().bottom;
        return { key: key.textContent, under };
      });
      assert.ok(at.under >= -1, `step ${i}: ${JSON.stringify(at)}`);
    }
    // four where there is room, on a low window one, and where one would leave the script under three lines, none
    const at = async (height: number) => {
      await page.setViewportSize({ width: 1280, height });
      return settled(page, size);
    };
    const tall = await at(1200);
    assert.ok(tall.rows > 3.9 && tall.rows <= 4.1 && tall.scrolls, JSON.stringify(tall));
    const low = await at(600);
    assert.ok(low.rows >= 0.9 && low.rows < 1.9 && low.scrolls && low.editor >= 66, JSON.stringify(low));
    const lower = await at(560);
    assert.ok(lower.list === 0 && lower.editor >= 66, JSON.stringify(lower));
    assert.ok(await page.getByRole("button", { name: "Install all (12)" }).isVisible());

    // two scripts that both need: looked up before, the line is never gone between them
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.getByRole("treeitem", { name: "two.jl" }).click();
    await titled(page, "two.jl needs 2 packages.").waitFor();
    await page.getByRole("treeitem", { name: "many.jl" }).click();
    await titled(page, "many.jl needs 12 packages.").waitFor();
    await page.evaluate(() => {
      const gone = { n: 0 };
      (window as unknown as { gone: typeof gone }).gone = gone;
      new MutationObserver(() => {
        if (!document.querySelector(".needs-notice")) gone.n++;
      }).observe(document.body, { childList: true, subtree: true });
    });
    for (const [file, n] of [
      ["two.jl", 2],
      ["many.jl", 12],
      ["two.jl", 2],
    ] as const) {
      await page.getByRole("treeitem", { name: file }).click();
      await titled(page, `${file} needs ${n} packages.`).waitFor();
    }
    assert.equal(await page.evaluate(() => (window as unknown as { gone: { n: number } }).gone.n), 0);
  } finally {
    await app.close();
    d.close();
  }
});

test("in a low window the script keeps three lines: the rows go first, then the console gives way", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-low-"),
    lab = path.join(tmp, "lab");
  // a long name, so the head wraps where the window is narrow
  const script = "a_rather_long_script_name_for_the_head.jl";
  put(lab, script, `using ${MANY.split(" ").join(", ")}\n${"y = 2\n".repeat(40)}`);
  const d = await daemon(tmp);
  const app = await startApp(lab, { tmp, bin: standIn(tmp, { general: GENERAL }), daemon: d.sock });
  try {
    const page = await app.page({ go: false, viewport: { width: 1280, height: 760 } });
    await page.goto(`${app.url}?open=${script}`);
    await titled(page, `${script} needs 12 packages.`).waitFor();
    const at = async (width: number, height: number) => {
      await page.setViewportSize({ width, height });
      return settled(page, () =>
        page.evaluate(() => {
          const one = (s: string) => document.querySelector<HTMLElement>(s);
          return {
            script: one(".ed .cm-scroller")?.clientHeight ?? 0,
            rows: one(".needs-rows")?.offsetHeight ?? 0,
            head: one(".needs-head")?.offsetHeight ?? 0,
            console: one(".mid > .cons")?.offsetHeight ?? 0,
          };
        }),
      );
    };
    const whole = (await at(1280, 760)).console;
    // the head alone is enough here, and the console stays as it is
    const some = await at(800, 600);
    assert.ok(some.script >= 66 && !some.rows && some.head && some.console === whole, JSON.stringify(some));
    for (const [width, height] of [
      [640, 480],
      [360, 500],
      [900, 400],
    ]) {
      const low = await at(width, height);
      const says = `${width} × ${height}: ${JSON.stringify(low)}`;
      assert.ok(low.script >= 66 && !low.rows && low.head && low.console >= 40 && low.console < whole, says);
    }
    // the line goes: the console is whole again
    await page.getByRole("button", { name: "Hide until the file opens again" }).click();
    await page.locator(".needs-notice").waitFor({ state: "detached" });
    assert.equal((await at(640, 480)).console, whole);
    // and the rows come back with the room
    await page.reload();
    await titled(page, `${script} needs 12 packages.`).waitFor();
    const tall = await at(1280, 760);
    assert.ok(tall.rows && tall.console === whole, JSON.stringify(tall));
  } finally {
    await app.close();
    d.close();
  }
});

test("a shared hub: a guest who may run code sees the line with its keys greyed, one who may not sees none", {
  skip: skip || (process.platform === "win32" && "a Unix socket"),
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-guest-");
  const hub = path.join(tmp, "hub"),
    home = path.join(tmp, "share");
  put(hub, ".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  put(hub, "lab.jl", "using Example, Compat\nx = 1\n");
  put(hub, "two.jl", "using Extra\ny = 2\n");
  fs.mkdirSync(home);
  const restore = setEnv({
    PAPERBOAT_BIN: standIn(tmp, { general: GENERAL }),
    PAPERBOAT_HOME: path.join(tmp, "home"),
    XDG_CONFIG_HOME: path.join(tmp, "config"),
  });
  const d = await daemon(tmp);
  const people = new Map<string, Access>();
  const shared = serveShared(
    new Folder(hub, { hub: true }),
    (req) => people.get(req.headers.cookie ?? ""),
    new Control(d.sock, false),
    home,
  );
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}/`;
  const browser = await launch();
  const open = async (name: string, execute: boolean) => {
    people.set(`session=${name}`, { name, color: 1, execute, session: crypto.randomUUID() });
    const context = await browser.newContext();
    await context.addCookies([{ name: "session", value: name, url, httpOnly: true }]);
    const page = await context.newPage();
    const asked: string[] = [];
    page.on("request", (r) => r.url().includes("/api/needs") && asked.push(r.url()));
    await page.goto(`${url}?open=lab.jl`);
    await page.locator(".cm-content").getByText("x = 1").waitFor();
    return { page, asked };
  };
  try {
    const rae = await open("Rae", true);
    const line = rae.page.locator(".needs-notice");
    await line.locator(".needs-head").getByText("lab.jl needs 2 packages.").waitFor();
    await rae.page.getByText("Only the host can install packages.").waitFor();
    for (const name of ["Install Example", "Install Compat", "Install all (2)"])
      assert.ok(await line.getByRole("button", { name }).isDisabled(), name);
    assert.ok(await line.getByRole("button", { name: "Hide until the file opens again" }).isEnabled());

    const ada = await open("Ada", false);
    // the host installs one: the guest who may run code is told to look again
    const state = path.join(tmp, "state.json");
    const s = JSON.parse(fs.readFileSync(state, "utf8"));
    fs.writeFileSync(state, JSON.stringify({ ...s, installed: [...s.installed, "Example"] }));
    d.tell(came("Example"));
    await line.locator(".needs-head").getByText("lab.jl needs 1 package.").waitFor();
    assert.ok(await line.getByRole("button", { name: "Install Compat" }).isDisabled());

    // from one script to another the line doesn't go and come, though the next one's text joins a moment later
    const show = async (file: string) => {
      await rae.page.getByRole("treeitem", { name: file }).click();
      await titled(rae.page, `${file} needs 1 package.`).waitFor();
      await rae.page
        .locator(".cm-content")
        .getByText(file === "two.jl" ? "y = 2" : "x = 1")
        .waitFor();
    };
    await show("two.jl");
    await show("lab.jl");
    await rae.page.evaluate(() => {
      const gone = { n: 0 };
      (window as unknown as { gone: typeof gone }).gone = gone;
      new MutationObserver(() => {
        if (!document.querySelector(".needs-notice")) gone.n++;
      }).observe(document.body, { childList: true, subtree: true });
    });
    await show("two.jl");
    await show("lab.jl");
    assert.equal(await rae.page.evaluate(() => (window as unknown as { gone: { n: number } }).gone.n), 0);

    // × is the guest's own: it hides the line in this window, also after the page was away
    await line.getByRole("button", { name: "Hide until the file opens again" }).click();
    await line.waitFor({ state: "detached" });
    await rae.page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await rae.page.waitForTimeout(500);
    await rae.page.evaluate(() => window.dispatchEvent(new Event("online")));
    await rae.page.waitForTimeout(2000);
    assert.equal(await line.count(), 0);
    assert.equal(await rae.page.getByText("Only the host can install packages.").count(), 0);
    assert.equal(await ada.page.locator(".needs-notice").count(), 0);
    assert.deepEqual(ada.asked, []);

    // what somebody else types elsewhere looks up nothing for the using line you are still on
    const cy = await open("Cy", true);
    await titled(cy.page, "lab.jl needs 1 package.").waitFor();
    await cy.page.locator(".cm-content").getByText("x = 1").click();
    await cy.page.keyboard.press("End");
    await cy.page.keyboard.press("Enter");
    await cy.page.keyboard.type("using Extra");
    const before = cy.asked.length;
    await ada.page.locator(".cm-content").getByText("using Extra").waitFor();
    await ada.page.locator(".cm-content").getByText("x = 1").click();
    await ada.page.keyboard.press("End");
    await ada.page.keyboard.type(" # a note");
    await cy.page.locator(".cm-content").getByText("x = 1 # a note").waitFor();
    await cy.page.waitForTimeout(1500);
    assert.equal(cy.asked.length, before);
    assert.equal(await cy.page.locator('[data-need="Extra"]').count(), 0);
    // the caret leaves it
    await cy.page.keyboard.press("ArrowUp");
    await cy.page.locator('[data-need="Extra"]').waitFor();
  } finally {
    await browser.close();
    shared.close();
    d.close();
    restore();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a shared hub: the host, signed in to the share, installs from the line, and a guest's keys stay greyed", {
  skip: skip || (process.platform === "win32" && "a Unix socket"),
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-host-");
  const hub = path.join(tmp, "hub"),
    home = path.join(tmp, "share");
  put(hub, ".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  put(hub, "lab.jl", "using Example, Compat\nx = 1\n");
  fs.mkdirSync(home);
  const restore = setEnv({
    PAPERBOAT_BIN: standIn(tmp, { general: GENERAL }),
    PAPERBOAT_HOME: path.join(tmp, "home"),
    XDG_CONFIG_HOME: path.join(tmp, "config"),
  });
  const d = await daemon(tmp);
  const people = new Map<string, Access>();
  const shared = serveShared(
    new Folder(hub, { hub: true }),
    (req) => people.get(req.headers.cookie ?? ""),
    new Control(d.sock, false),
    home,
  );
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}/`;
  const browser = await launch();
  const open = async (name: string, role: "host" | "guest") => {
    people.set(`session=${name}`, { name, role, color: 1, execute: true, session: crypto.randomUUID() });
    const context = await browser.newContext();
    await context.addCookies([{ name: "session", value: name, url, httpOnly: true }]);
    const page = await context.newPage();
    await page.goto(`${url}?open=lab.jl`);
    await titled(page, "lab.jl needs 2 packages.").waitFor();
    return page;
  };
  try {
    const host = await open("Ada", "host");
    const guest = await open("Rae", "guest");
    const line = host.locator(".needs-notice");
    assert.equal(await host.getByText("Only the host can install packages.").count(), 0);
    await guest.getByText("Only the host can install packages.").waitFor();
    assert.ok(await guest.getByRole("button", { name: "Install Example" }).isDisabled());

    // how far it is, then installed, as in the host's desktop window; the guest's line follows
    await line.getByRole("button", { name: "Install Example" }).click();
    const row = line.locator('[data-need="Example"]');
    await row.getByText("installing", { exact: true }).waitFor();
    fs.writeFileSync(path.join(tmp, "go-Example"), "");
    await row.getByText("installed", { exact: true }).waitFor();
    d.tell(came("Example"));
    await titled(host, "lab.jl needs 1 package.").waitFor();
    await titled(guest, "lab.jl needs 1 package.").waitFor();
    assert.equal(fs.readFileSync(path.join(tmp, "adds"), "utf8"), "Example\n");
  } finally {
    await browser.close();
    shared.close();
    d.close();
    restore();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
