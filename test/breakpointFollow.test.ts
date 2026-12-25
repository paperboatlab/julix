// A breakpoint stays beside its line: typed above, undone, written above by another program (in a shared hub, what
// others type reaches the owner's window so), also while another script shows. Needs the built page (npm run build) and
// a Chrome; no Julia.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";

/** The text beside each breakpoint dot in the gutter. */
const marked = (page: Page) =>
  page.evaluate(() => {
    const lines = [...document.querySelectorAll<HTMLElement>(".ed .cm-content .cm-line")];
    return [...document.querySelectorAll<HTMLElement>(".ed .cm-bps .bp")]
      .filter((dot) => getComputedStyle(dot).visibility !== "hidden")
      .map((dot) => {
        const box = dot.getBoundingClientRect(),
          mid = box.top + box.height / 2;
        return lines.find((l) => l.getBoundingClientRect().top <= mid && mid < l.getBoundingClientRect().bottom)
          ?.textContent;
      });
  });
/** The breakpoints' line numbers as the page keeps them, for `file`. */
const kept = (page: Page, file: string) =>
  page.evaluate(
    (f) =>
      (JSON.parse(localStorage.getItem("julix.breakpoints") ?? "{}")[f] ?? []).map((b: { line: number }) => b.line),
    file,
  );

test("a breakpoint follows its line when lines are added or removed above it", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-bpfollow-");
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  const script = path.join(ws, "a.jl");
  fs.writeFileSync(script, "first = 1\nsecond = 2\ntarget = first + second\nlast = 4\n");
  fs.writeFileSync(path.join(ws, "b.jl"), "other = 1\n");
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 860 } });
    const row = (n: string) => page.getByRole("treeitem", { name: new RegExp(`^${n}\\.jl`) });
    const line = (text: string) => page.locator(".ed .cm-line", { hasText: text }).first();
    const until = async (what: string, want: unknown, got: () => Promise<unknown>) => {
      const end = Date.now() + 8000;
      while (JSON.stringify(await got()) !== JSON.stringify(want) && Date.now() < end) await page.waitForTimeout(50);
      assert.deepEqual(await got(), want, what);
    };
    const beside = async (what: string, at: number) => {
      await until(what, ["target = first + second"], () => marked(page));
      await until(what, [at], () => kept(page, "a.jl"));
    };
    await row("a").dblclick();
    await line("target").click();
    await page.keyboard.press("F9");
    await beside("set", 3);

    await line("first = 1").click();
    await page.keyboard.press("Home");
    await page.keyboard.type("# one\n# two\n");
    await beside("typed above", 5);
    await page.keyboard.press("ControlOrMeta+z");
    await until("undone", true, async () => (await kept(page, "a.jl"))[0] < 5);
    await until("undone", ["target = first + second"], () => marked(page));

    // Enter at the start of its own line pushes it down with its text
    await line("target").click();
    await page.keyboard.press("Home");
    const before = (await kept(page, "a.jl"))[0];
    await page.keyboard.press("Enter");
    await beside("Enter before it", before + 1);

    // saved, then another program's lines above: the same as another person's edit in a shared hub
    await until("saved", true, async () => fs.readFileSync(script, "utf8").includes("\n\ntarget"));
    const at = (await kept(page, "a.jl"))[0];
    fs.writeFileSync(script, `# from elsewhere\n# again\n${fs.readFileSync(script, "utf8")}`);
    await line("from elsewhere").waitFor({ timeout: 8000 });
    await beside("written above from elsewhere", at + 2);

    // while another script shows
    await row("b").dblclick();
    await line("other").waitFor();
    fs.writeFileSync(script, `# while away\n${fs.readFileSync(script, "utf8")}`);
    await row("a").click();
    await line("while away").waitFor({ timeout: 8000 });
    await beside("written above while another script showed", at + 3);

    // its line taken away takes it
    await line("target").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Shift+Home");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    await until("line removed", [], () => kept(page, "a.jl"));
    await until("line removed", [], () => marked(page));
  } finally {
    await app.close();
  }
});
