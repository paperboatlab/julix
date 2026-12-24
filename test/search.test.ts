// Ctrl K in the built page: what it starts with, with a script open and with none, with files chosen and with something used lately; a command found by another word than
// its name; why one can't run, and what comes first; Search… first in Help. The words themselves: searchWords.test.ts.
// Needs the built page (npm run build) and a Chrome, as f1.test.ts. PB_SHOTS=<dir> keeps pictures.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";

test("Ctrl K starts with what can run, finds a command by another word, and says why one can't run", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-search-");
  const hub = path.join(tmp, "hub"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h_search"\nname = "Furuta Lab"\nschema = 3\n');
  fs.writeFileSync(path.join(hub, "swing_up.jl"), "## Plot\nθ = range(0, 2π; length = 200)\n");
  fs.writeFileSync(path.join(hub, "tune.jl"), "k = 2.5\n");
  quietCli(cli);
  const app = await startApp(hub, { tmp, bin: cli });
  const shots = process.env.PB_SHOTS;
  try {
    const page = await app.page({ viewport: { width: 1200, height: 800 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const shoot = async (name: string) => {
      if (!shots) return;
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(shots, `jul-${name}-${scheme}.png`) });
      }
      await page.emulateMedia({ colorScheme: "light" });
    };
    const field = page.getByRole("combobox"),
      // each row's name, without the word that found it or the detail beside it
      names = () =>
        page.locator("#pb-search-list [role=option]").evaluateAll((els) =>
          els.map((e) => {
            const name = e.children[1].cloneNode(true) as Element;
            for (const s of name.querySelectorAll("small")) s.remove();
            return name.textContent!.trim();
          }),
        ),
      // the names of the rows under a heading
      under = (heading: string) =>
        page.locator("#pb-search-list").evaluate((list, heading) => {
          const out: string[] = [];
          let on = false;
          for (const e of list.querySelectorAll(".search-group, [role=option]"))
            if (e.matches(".search-group")) on = e.textContent === heading;
            else if (on) out.push(e.children[1].firstChild!.textContent!.trim());
          return out;
        }, heading);

    // no script open: nothing to run yet
    await page.getByRole("treeitem", { name: /^swing_up/ }).waitFor();
    await page.keyboard.press("ControlOrMeta+k");
    await field.waitFor();
    assert.deepEqual(await names(), ["New script", "Board", "Open folder…", "Julia's docs"]);
    await page.keyboard.press("Escape");

    await page.getByRole("treeitem", { name: /^swing_up/ }).click();
    await page.locator(".ed .cm-content").waitFor();
    await page.keyboard.press("ControlOrMeta+k");
    await field.waitFor();
    assert.equal((await names())[0], "Run swing_up.jl");
    await shoot("first");
    await field.fill("console");
    assert.match((await names())[0], /REPL$/);
    await page.getByText("One line of Julia at a time.").waitFor();
    await shoot("console");
    // the packages are the Launcher's: the row says so, with the way there under it
    await field.fill("install a package");
    const rows = await names();
    const at = rows.indexOf("Julia packages…");
    assert.ok(at >= 0 && at < 3, rows.join(", "));
    assert.equal(rows[at + 1], "First: Manage runtimes…");
    await shoot("install");
    await page.keyboard.press("Escape");

    // what was chosen comes back, also in a window opened anew
    await page.keyboard.press("ControlOrMeta+k");
    await field.fill("board");
    assert.equal((await names())[0], "Board");
    await page.keyboard.press("Enter");
    await field.waitFor({ state: "detached" });
    await page.reload();
    await page.getByRole("treeitem", { name: /^swing_up/ }).waitFor();
    await page.keyboard.press("ControlOrMeta+k");
    await field.waitFor();
    assert.deepEqual(await under("Lately"), ["Board"]);
    await page.keyboard.press("Escape");
    // files chosen in Files: first what can be done with them
    for (const file of [/^swing_up/, /^tune/])
      await page.getByRole("treeitem", { name: file }).click({ modifiers: ["ControlOrMeta"] });
    await page.keyboard.press("ControlOrMeta+k");
    await field.waitFor();
    assert.deepEqual(await under("For 2 files"), ["Make a package from these…"]);
    assert.deepEqual(await under("Lately"), ["Board"]);
    await shoot("lately");
    await page.keyboard.press("Escape");

    await page.getByRole("menuitem", { name: "Help", exact: true }).click();
    assert.match(await page.getByRole("menu").last().getByRole("menuitem").first().innerText(), /^Search…/);
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }
});
