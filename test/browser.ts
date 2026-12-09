// What the browser tests share: the Chrome to drive, why a test is skipped without one, and the app itself (the server
// on a free port, its environment kept inside the test's folder, and a browser).
// A browser test needs the built page (npm run build) and a Chrome or Chromium: set CHROME, or have one where Linux
// keeps it. Without either it is skipped.
import fs from "node:fs";
import type http from "node:http";
import path from "node:path";
import { type Browser, type BrowserContextOptions, chromium, type LaunchOptions, type Page } from "playwright-core";
import { Control } from "../server/control.ts";
import type { Examples } from "../server/examples.ts";
import { serve } from "../server/main.ts";
import type { Share } from "../server/share.ts";
import { setEnv } from "./helpers.ts";

// the browser itself, not a wrapper script that outlives close() (Fedora's /usr/bin/chromium-browser)
export const chrome = [
  process.env.CHROME,
  "/usr/bin/google-chrome",
  "/usr/lib64/chromium-browser/chromium-browser",
  "/usr/lib/chromium/chromium",
  "/usr/bin/chromium",
].find((p) => p && fs.existsSync(p));
export const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));

/** Why a browser test can't run here, or false when it can: the `skip` option of `test`. */
export const skip =
  process.platform !== "linux"
    ? "Linux only"
    : !built
      ? "no dist/ (npm run build)"
      : !chrome && "no Chrome (set CHROME)";

/** The Chrome to drive (`chrome`), with Playwright's options. */
export const launch = (o: LaunchOptions = {}) => chromium.launch({ executablePath: chrome, ...o });

/** The window keys of a Paperboat window, for `addInitScript`: the page then draws its own minimise, maximise and close. */
export const PAPERBOAT_WINDOW = `window.paperboatWindow = { platform: "linux", minimize() {}, toggleMaximize() {}, close() {}, setZoom() {}, onMaximized(fn) { fn(false); return () => {}; } };`;

/** The port a server listens on. */
export const portOf = (server: http.Server) => (server.address() as { port: number }).port;

export interface App {
  server: http.Server;
  browser: Browser;
  /** The page's address, ending in "/". */
  url: string;
  /** A new page in a context of its own (no storage shared with the others), at `url` unless `go` is false. */
  page(o?: BrowserContextOptions & { go?: boolean }): Promise<Page>;
  /** Closes the browser and the server, puts the environment back and deletes `tmp`. */
  close(): Promise<void>;
}

export interface AppOptions {
  /** The test's folder: deleted on close. */
  tmp: string;
  /** PAPERBOAT_HOME: `tmp/home` unless given; false keeps the environment's (the sandbox's, for a real paperboatd). */
  home?: string | false;
  /** XDG_CONFIG_HOME: `tmp/config` unless given; false keeps the environment's. */
  config?: string | false;
  /** PAPERBOAT_BIN, the paperboat CLI the server runs: the environment's unless given. */
  bin?: string;
  /** The paperboatd the server talks to: `tmp/control.sock`, where nothing answers and nothing is started, unless
   *  given; "real" is the environment's own (the sandbox's), started when it isn't running. */
  daemon?: string | "real";
  /** serve's `share` and `known` (the examples), when a test needs its own. */
  share?: Share | null;
  known?: Examples;
}

/** Julix's server on `dir` (null: the Start page) and a browser to drive it, once the folder is open. */
export async function startApp(dir: string | null, o: AppOptions): Promise<App> {
  const restore = setEnv({
    ...(o.home !== false && { PAPERBOAT_HOME: o.home ?? path.join(o.tmp, "home") }),
    ...(o.config !== false && { XDG_CONFIG_HOME: o.config ?? path.join(o.tmp, "config") }),
    ...(o.bin && { PAPERBOAT_BIN: o.bin }),
  });
  const control =
    o.daemon === "real" ? new Control() : new Control(o.daemon ?? path.join(o.tmp, "control.sock"), false);
  const { server, ready } = serve(dir, 0, control, o.share, o.known);
  await new Promise((r) => server.once("listening", r));
  const browser = await launch();
  const url = `http://127.0.0.1:${portOf(server)}/`;
  await ready;
  return {
    server,
    browser,
    url,
    async page({ go = true, ...options } = {}) {
      const page = await (await browser.newContext(options)).newPage();
      if (go) await page.goto(url);
      return page;
    },
    async close() {
      await browser.close();
      server.closeAllConnections(); // the page's /events stream
      await new Promise((r) => server.close(r));
      restore();
      fs.rmSync(o.tmp, { recursive: true, force: true });
    },
  };
}
