// What the browser tests share: the Chrome to drive, why a test is skipped without one, and the app itself (the server
// as test/server.ts starts it, and a browser).
// A browser test needs the built page (npm run build) and a Chrome or Chromium: set CHROME, or have one where Linux or
// macOS keeps it. Without either it is skipped.
// On a Mac a chord's Ctrl is Cmd (CodeMirror's Mod, the kit's chords) and a Ctrl click is a right click: a test presses
// ControlOrMeta for them, Control on Linux.
import "./ownFolders.ts";
import fs from "node:fs";
import { type Browser, type BrowserContextOptions, chromium, type LaunchOptions, type Page } from "playwright-core";
import { type ServerOptions, type Started, startServer } from "./server.ts";

export { portOf } from "./server.ts";

/** Where a Chrome or Chromium is kept, after CHROME: Linux's, then macOS's. The browser itself, not a wrapper script
 * that outlives close() (Fedora's /usr/bin/chromium-browser). */
export const CHROMES = [
  "/usr/bin/google-chrome",
  "/usr/lib64/chromium-browser/chromium-browser",
  "/usr/lib/chromium/chromium",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];

/** The Chrome to drive: CHROME, else the first of CHROMES there is. */
export const findChrome = (env: NodeJS.ProcessEnv = process.env, exists: (p: string) => boolean = fs.existsSync) =>
  [env.CHROME, ...CHROMES].find((p) => p && exists(p));

export const chrome = findChrome();
export const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));

/** Why a browser test can't run here, or false when it can: the `skip` option of `test`. */
export const skip = !built ? "no dist/ (npm run build)" : !chrome && "no Chrome (set CHROME)";

/** The Chrome to drive (`chrome`), with Playwright's options. */
export const launch = (o: LaunchOptions = {}) => chromium.launch({ executablePath: chrome, ...o });

/** The window keys of a Paperboat window, for `addInitScript`: the page then draws its own minimise, maximise and close. */
export const PAPERBOAT_WINDOW = `window.paperboatWindow = { platform: "linux", minimize() {}, toggleMaximize() {}, close() {}, setZoom() {}, onMaximized(fn) { fn(false); return () => {}; } };`;

/** A Paperboat window that keeps what it is told is unsaved, and how to save that. */
export const TOLD = `${PAPERBOAT_WINDOW} window.paperboatWindow.unsaved = (names, save) => Object.assign(window, { named: names, saveNamed: save });`;
export type Told = { named?: string[]; saveNamed: () => Promise<unknown> };

/** What the window was told is unsaved, in any order, within five seconds. */
export const named = (page: Page, names: string[]) =>
  page.waitForFunction(
    (want) => JSON.stringify([...((window as unknown as Told).named ?? [])].sort()) === want,
    JSON.stringify([...names].sort()),
    { timeout: 5000 },
  );
/** The window's Save: "saved", or why it couldn't. */
export const saveNamed = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as Told).saveNamed().then(
      () => "saved",
      (e: Error) => e.message,
    ),
  );

export interface App extends Started {
  browser: Browser;
  /** A new page in a context of its own (no storage shared with the others), at `url` unless `go` is false. */
  page(o?: BrowserContextOptions & { go?: boolean }): Promise<Page>;
  /** Closes the browser and the server, puts the environment back and deletes `tmp`. */
  close(): Promise<void>;
}

/** Julix's server on `dir` (null: the Start page), as startServer starts it, and a browser to drive it. */
export async function startApp(dir: string | null, o: ServerOptions): Promise<App> {
  const started = await startServer(dir, o);
  const browser = await launch();
  return {
    ...started,
    browser,
    async page({ go = true, ...options } = {}) {
      const page = await (await browser.newContext(options)).newPage();
      if (go) await page.goto(started.url);
      return page;
    },
    async close() {
      await browser.close();
      await started.close();
    },
  };
}

/** Ctrl as the page shows it: ⌘ on a Mac (paperboat-ui's describe, julix#142). */
export const CTRL = process.platform === "darwin" ? "⌘" : "Ctrl";
/** Alt as the page shows it: Option on a Mac. */
export const ALT = process.platform === "darwin" ? "Option" : "Alt";

/** What the page works while `act` runs, counted and not timed, so that it is the same on a busy machine: how many of
 *  the page's functions are called (V8's own count of its scripts' calls), and how often a canvas is drawn on. */
export async function workOf(page: Page, act: () => Promise<void>) {
  await page.evaluate(() => {
    const w = window as unknown as { __draws?: number };
    if (w.__draws === undefined) {
      const context = CanvasRenderingContext2D.prototype;
      for (const name of ["stroke", "fill", "fillText"] as const) {
        const draw = context[name] as (...args: unknown[]) => void;
        Object.assign(context, {
          [name](this: CanvasRenderingContext2D, ...args: unknown[]) {
            (w.__draws as number)++;
            return draw.apply(this, args);
          },
        });
      }
    }
    w.__draws = 0;
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.startPreciseCoverage", { callCount: true, detailed: false });
  const calls = async () => {
    const { result } = await cdp.send("Profiler.takePreciseCoverage"); // the calls since the last time it was asked
    const own = result.filter((script) => script.url.startsWith("http"));
    return own.reduce((n, script) => n + script.functions.reduce((m, f) => m + f.ranges[0].count, 0), 0);
  };
  await calls();
  await act();
  const work = {
    calls: await calls(),
    draws: await page.evaluate(() => (window as unknown as { __draws: number }).__draws),
  };
  await cdp.detach();
  return work;
}
