// An example that needs a newer Julix, or Paperboat first (paperboat#1254), in a browser with a stand-in paperboat: the
// kit's dialog in place of the error, and its one key opens the Launcher on what is needed.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { PAPERBOAT_WINDOW, skip, startApp } from "./browser.ts";
import { fakeCli, tempDir } from "./helpers.ts";

test("an example that needs a newer Julix says to close it, and its key opens the Launcher", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-app-offer-");
  const log = path.join(tmp, "commands.log"),
    later = path.join(tmp, "paperboat-first"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "# offer test\n");
  const example = {
    id: "julix/01-matrices",
    app: "julix",
    kind: "julix",
    name: "01 Matrices",
    description: "Arrays and linear algebra",
    path: "/x/julix/01-matrices",
  };
  const needs = {
    app: "julix",
    label: "Julix",
    needed: "0.99.0",
    have: "0.15.0",
    action: "update",
    example: "01 Matrices",
  };
  const cli = fakeCli(
    path.join(tmp, "paperboat"),
    `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2).join(" ");
fs.appendFileSync(${JSON.stringify(log)}, args + "\\n");
const say = (answer, code = 0) => { console.log(JSON.stringify(answer)); process.exitCode = code; };
if (args === "settings" || args.startsWith("settings ")) say({});
else if (args.startsWith("example list --app julix")) say([${JSON.stringify(example)}]);
else if (args.startsWith("example open julix/01-matrices ")) {
  const first = fs.existsSync(${JSON.stringify(later)}) ? { paperboat: "0.99.0" } : {};
  say({ error: "needs a newer Julix", needs_app: { ...${JSON.stringify(needs)}, ...first } }, 2);
} else say([]);
`,
  );
  const app = await startApp(ws, { tmp, bin: cli, daemon: "real" });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 860 }, reducedMotion: "reduce" });
    await page.locator(".filesp").getByText("a.jl", { exact: true }).click();
    await page.locator(".cm-content").waitFor();
    const asked = (line: string) => fs.readFileSync(log, "utf8").split("\n").includes(line);
    const open = async (title: string) => {
      await page.locator(".cm-content").focus();
      await page.keyboard.press("Control+k");
      const search = page.locator(".search-box");
      await search.getByRole("combobox").fill("01 Matrices");
      await search.getByText(/Open example: 01 Matrices/).click();
      const dialog = page.getByRole("dialog", { name: title });
      await dialog.waitFor();
      return dialog;
    };

    let dialog = await open("Update Julix?");
    assert.match(
      (await dialog.textContent()) ?? "",
      /01 Matrices opens with Julix 0\.99\.0; you have 0\.15\.0\. Close Julix, then update it in the Launcher\./,
    );
    if (process.env.PB_SHOTS) await page.screenshot({ path: path.join(process.env.PB_SHOTS, "julix-offer.png") });
    await dialog.getByRole("button", { name: "Open Launcher", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    await page.waitForTimeout(500);
    assert.ok(asked("launcher --page apps --json"));

    fs.writeFileSync(later, "");
    dialog = await open("Update Paperboat first");
    await dialog.getByRole("button", { name: "Update Paperboat", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    await page.waitForTimeout(500);
    assert.ok(asked("launcher --update --json"));
  } finally {
    await app.close();
  }
});

test("an example that needs a newer Julix with --reopen shows Update and open and runs --example", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-app-offer-reopen-");
  const log = path.join(tmp, "commands.log"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "# offer test\n");
  const example = {
    id: "julix/01-matrices",
    app: "julix",
    kind: "julix",
    name: "01 Matrices",
    description: "Arrays and linear algebra",
    path: "/x/julix/01-matrices",
  };
  const needs = {
    app: "julix",
    label: "Julix",
    needed: "0.99.0",
    have: "0.15.0",
    action: "update",
    example: "01 Matrices",
  };
  const cli = fakeCli(
    path.join(tmp, "paperboat"),
    `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2).join(" ");
fs.appendFileSync(${JSON.stringify(log)}, args + "\\n");
const say = (answer, code = 0) => { console.log(JSON.stringify(answer)); process.exitCode = code; };
if (args === "settings" || args.startsWith("settings ")) say({});
else if (args.startsWith("example list --app julix")) say([${JSON.stringify(example)}]);
else if (args.startsWith("example open julix/01-matrices ")) {
  say({ error: "needs a newer Julix", needs_app: ${JSON.stringify(needs)} }, 2);
} else if (args === "app update julix --reopen --dry-run --json") {
  say({ app: "julix", ends: [{ kind: "people", words: "2 people are in Lab; what runs there ends" }] });
} else if (args === "app update julix --reopen --example julix/01-matrices --json") {
  say({ handed: true });
} else say([]);
`,
  );
  const app = await startApp(ws, { tmp, bin: cli, daemon: "real" });
  try {
    // in a Paperboat window: a browser's tab can't be closed and reopened, so it offers no Update and open
    const page = await app.page({ viewport: { width: 1400, height: 860 }, reducedMotion: "reduce", go: false });
    await page.addInitScript(PAPERBOAT_WINDOW);
    await page.goto(app.url);
    await page.locator(".filesp").getByText("a.jl", { exact: true }).click();
    await page.locator(".cm-content").waitFor();
    await page.locator(".cm-content").focus();
    await page.keyboard.press("Control+k");
    const search = page.locator(".search-box");
    await search.getByRole("combobox").fill("01 Matrices");
    await search.getByText(/Open example: 01 Matrices/).click();
    const dialog = page.getByRole("dialog", { name: "Update Julix?" });
    await dialog.waitFor();
    const text = (await dialog.textContent()) ?? "";
    assert.match(text, /Julix saves your work, closes, updates and opens again where you were\./);
    assert.match(text, /2 people are in Lab; what runs there ends\./);
    await dialog.getByRole("button", { name: "Update and open", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    await page.waitForTimeout(500);
    const lines = fs.readFileSync(log, "utf8").split("\n");
    assert.ok(lines.includes("app update julix --reopen --dry-run --json"));
    assert.ok(lines.includes("app update julix --reopen --example julix/01-matrices --json"));
  } finally {
    await app.close();
  }
});
