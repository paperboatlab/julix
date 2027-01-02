// Reopen fixture test for useWorkspace's example offer:
// - dry-run returning `ends` with `working() === true` -> "Update and open" + working warning + ends line
// - older Paperboat (dry-run error / no `ends`) -> falls back to "Open Launcher"
// - guest in a shared hub (`data-shared`) -> no reopen key and no dry-run request
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { build } from "esbuild";
import { PAPERBOAT_WINDOW, launch, skip } from "./browser.ts";

const NEEDS_APP = {
  app: "julix",
  label: "Julix",
  needed: "0.99.0",
  have: "0.15.0",
  action: "update",
  example: "01 Matrices",
};
const ENDS = [{ kind: "people", words: "2 people are in Lab; what runs there ends" }];

test("useWorkspace example offer: Update and open with working warning, old-CLI fallback, and no key for guests", {
  skip,
  timeout: 90_000,
}, async () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "julix-reopen-"));
  const fixture = path.join(scratch, "fixture.tsx");
  const bundle = path.join(scratch, "fixture.js");
  fs.writeFileSync(
    fixture,
    `
import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { useExampleOffer } from "@paperboatlab/ui";
import { useWorkspace } from ${JSON.stringify(path.resolve(import.meta.dirname, "../client/useWorkspace.ts"))};

const NEEDS = {
  app: "julix",
  label: "Julix",
  needed: "0.99.0",
  have: "0.15.0",
  action: "update" as const,
  example: "01 Matrices",
};

function Fixture() {
  const workingRef = useRef(document.documentElement.dataset.working === "1");
  const isGuest = document.documentElement.hasAttribute("data-shared");
  const switching = useRef(false);
  const ws = useWorkspace({
    ws: null,
    home: undefined,
    example: null,
    examples: [],
    setExamples: () => {},
    hubs: [],
    readHubs: () => [],
    recent: [],
    setRecent: () => {},
    setDialog: () => {},
    show: () => 1,
    fail: () => 1,
    guard: (_w, fn) => fn(),
    switching,
    systemDialogs: null,
    open: () => {},
    opener: { start: () => {}, stop: () => {}, busy: false } as never,
    working: () => workingRef.current,
  });
  // Guest offer check: verify no reopen or launcher key even if a needs_app answer arrives
  const guestOffer = useExampleOffer({
    examples: [],
    open: async () => {
      throw Object.assign(new Error("needs a newer Julix"), { needs_app: NEEDS });
    },
    plan: async () => ({}),
    install: async () => {},
    show: () => 1,
    said: { installing: () => ({ title: "" }), installed: () => ({ title: "" }), notInstalled: () => ({ title: "" }) },
    failed: () => {},
    app: { guest: true, open: () => {} },
  });
  return (
    <main>
      <button type="button" onClick={() => void (isGuest ? guestOffer.openExample("julix/01-matrices") : ws.openExample("julix/01-matrices"))}>Open example</button>
      <button type="button" onClick={() => void ws.openExample("julix/01-matrices")}>Workspace open</button>
      {isGuest ? guestOffer.offer : ws.offer}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Fixture />);
`,
  );
  await build({
    entryPoints: [fixture],
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    outfile: bundle,
    jsx: "automatic",
    nodePaths: [path.resolve(import.meta.dirname, "../node_modules")],
    loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    logLevel: "silent",
  });

  const asked: string[] = [];
  let mode: "reopen" | "old" = "reopen";
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/fixture.js") {
      res.writeHead(200, { "content-type": "text/javascript" });
      res.end(fs.readFileSync(bundle));
      return;
    }
    if (url.pathname === "/" || url.pathname === "/working" || url.pathname === "/guest") {
      const shared = url.pathname === "/guest" ? " data-shared" : "";
      const working = url.pathname === "/working" ? "1" : "0";
      res.writeHead(200, { "content-type": "text/html" });
      res.end(
        `<!doctype html><html${shared} data-working="${working}"><body><div id="root"></div><script src="/fixture.js"></script></body></html>`,
      );
      return;
    }
    if (url.pathname.startsWith("/api/")) asked.push(url.pathname);
    if (url.pathname === "/api/examples/open") {
      res.writeHead(409, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "needs a newer Julix", needs_app: NEEDS_APP }));
      return;
    }
    if (url.pathname === "/api/apps/reopen") {
      if (mode === "old") {
        res.writeHead(502, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "unknown flag --reopen" }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ app: "julix", ends: ENDS }));
      return;
    }
    if (url.pathname === "/api/launcher") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{}");
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const base = `http://127.0.0.1:${addr.port}`;
  const browser = await launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    // in a Paperboat window: a browser's tab can't be closed and reopened, so it offers no Update and open
    await page.addInitScript(PAPERBOAT_WINDOW);
    // 1. working=true with --reopen ends
    asked.length = 0;
    mode = "reopen";
    await page.goto(`${base}/working`);
    await page.getByRole("button", { name: "Open example" }).click();
    const dialog = page.locator(".dialog");
    await dialog.waitFor();
    const text = (await dialog.textContent()) ?? "";
    assert.match(text, /Julix saves your work, closes, updates and opens again where you were\./);
    assert.match(text, /Julix is still working\. Closing now stops it; what it is doing or hasn't saved is lost\./);
    assert.match(text, /2 people are in Lab; what runs there ends\./);
    await dialog.getByRole("button", { name: "Update and open", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(asked, ["/api/examples/open", "/api/apps/reopen", "/api/apps/reopen"]);

    // 2. older Paperboat -> falls back to Open Launcher
    asked.length = 0;
    mode = "old";
    await page.goto(`${base}/`);
    await page.getByRole("button", { name: "Open example" }).click();
    await dialog.waitFor();
    assert.doesNotMatch((await dialog.textContent()) ?? "", /is still working/);
    await dialog.getByRole("button", { name: "Open Launcher", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.ok(asked.includes("/api/launcher"));

    // 3. guest in a shared hub -> no reopen/launcher key and never asks /api/apps/reopen
    asked.length = 0;
    mode = "reopen";
    await page.goto(`${base}/guest`);
    await page.getByRole("button", { name: "Open example" }).click();
    await dialog.waitFor();
    assert.equal(
      await dialog.getByRole("button", { name: /Update and open|Install and open|Open Launcher/ }).count(),
      0,
    );
    await page.getByRole("button", { name: "Workspace open" }).click();
    assert.ok(!asked.includes("/api/apps/reopen"));
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});
