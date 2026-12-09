// Morph QA N1: a morph into Julix on another folder than it last ran on (every first morph into an example) dropped the
// file it was asked to open: `/?open=knobs.jl` opened it, then the workspace's load found another root than the one the
// tabs were kept for and emptied the strip, the asked-for tab with it. The kept tabs go; the asked-for one stays.
// Needs the built page (npm run build) and a Chrome, as previewTabs.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { tempDir, quietCli } from "./helpers.ts";

test("?open= opens its file when Julix last ran on another folder (Morph QA N1)", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-open-root-");
  const ws = path.join(tmp, "example"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(path.join(ws, "pedal"), { recursive: true });
  fs.writeFileSync(path.join(ws, "pedal", "knobs.jl"), "knobs = 1  # the knobs\n");
  fs.writeFileSync(path.join(ws, "other.jl"), "other = 1\n");
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const context = await app.browser.newContext();
    // Julix last ran on the user's own hub, with a tab of its own there
    await context.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("julix.root", JSON.stringify("/home/someone/Documents/paperboat/my-hub"));
      localStorage.setItem("julix.tabs", JSON.stringify(["mine.jl"]));
      localStorage.setItem("julix.current", JSON.stringify("mine.jl"));
    });
    const page = await context.newPage();
    await page.goto(`${app.url}?open=pedal%2Fknobs.jl`);
    const strip = () =>
      page.locator('[role="tablist"][aria-label="Open scripts"] [role="tab"] .editor-tab-name').allTextContents();
    await page.getByRole("treeitem").first().waitFor({ timeout: 10_000 }); // the workspace has loaded
    await page.waitForTimeout(1500); // and anything after it
    const tabs = await strip();
    assert.deepEqual(tabs, ["knobs.jl"], "the asked-for file, and none of the other folder's tabs");
  } finally {
    await app.close();
  }
});
