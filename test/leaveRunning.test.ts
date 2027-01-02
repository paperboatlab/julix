// Leaving the folder while a run goes (julix#586): asked first, in the words of the question as the window closes, and
// nothing stops before the answer. Keep open keeps the run, the tabs and the typing; Close anyway ends the run and
// loads the page for where it went, asking nothing more. With unsaved typing one question covers both. The window counts
// as the server's last, so the page's beforeunload is armed as in the app. A stand-in paperboatd whose Julia holds the
// run; no Podman, no Julia. Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { quietCli, tempDir } from "./helpers.ts";

async function until(ok: () => boolean | Promise<boolean>, what: string) {
  for (const end = Date.now() + 10_000; !(await ok()); await delay(20)) assert.ok(Date.now() < end, what);
}

/** Julix on a folder with two scripts, its page with a.jl open and a run of it that goes until `end` is called; another
 *  folder in the recent list. */
async function running() {
  const tmp = tempDir("julix-leave-"),
    ws = path.join(tmp, "ws"),
    other = path.join(tmp, "other");
  fs.mkdirSync(ws);
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(ws, "a.jl"), "long = 1\n");
  fs.writeFileSync(path.join(ws, "b.jl"), "b = 2\n");
  const d = await daemon(tmp);
  let end = () => {};
  const held = new Promise<Record<string, string>>((r) => {
    end = () => r({ "text/plain": "done at last" });
  });
  const ops: string[] = [];
  d.on.control = (op) => void ops.push(op);
  d.on.eval = (code, cell) => (cell !== "julix: warm-up" && code.includes("long = 1") ? held : undefined);
  const a = await startApp(ws, { tmp, bin: quietCli(path.join(tmp, "paperboat")), daemon: d.sock });
  await a.call("POST", "/api/workspace", { kind: "folder", path: other });
  await a.call("POST", "/api/workspace", { kind: "folder", path: ws });
  const context = await a.browser.newContext({ viewport: { width: 1280, height: 800 } });
  // the server says of a lone window that it is the last one: then the page asks as it is left (the kit's lastWindow)
  await context.addInitScript(() => Object.assign(window, { paperboatWindows: 1 }));
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const leaveQuestions: string[] = [];
  page.on("dialog", (dialog) => {
    leaveQuestions.push(dialog.type());
    void dialog.dismiss(); // as Keep open
  });
  await page.goto(`${a.url}?open=a.jl`);
  await page.locator(".cm-content").getByText("long = 1").waitFor();
  await page.locator(".cm-content").click();
  await page.keyboard.press("F5");
  await page.locator(".cons .clines").getByText("running…").waitFor();
  ops.length = 0;
  return {
    tmp,
    ws,
    other,
    page,
    ops,
    leaveQuestions,
    end: () => end(),
    open: async () => ((await a.call("GET", "/api/workspace")).json.workspace?.root ?? null) as string | null,
    async close() {
      end();
      await a.close();
      d.close();
    },
  };
}

async function menu(page: Page, ...items: string[]) {
  await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
  for (const name of items) await page.getByRole("menuitem", { name }).first().click();
}

const WAYS: Record<string, (page: Page, other: string) => Promise<void>> = {
  "Close folder": (page) => menu(page, "Close folder"),
  "Open folder…": async (page, other) => {
    await menu(page, "Open folder…");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill(other);
    await dialog.getByRole("textbox").press("Enter");
  },
  "Open recent": (page) => menu(page, "Open recent", "other"),
};

const asked = (page: Page) => page.getByRole("dialog", { name: "Julix is still working" });

for (const [way, leave] of Object.entries(WAYS)) {
  test(`${way} during a run asks first: Keep open keeps it all, Close anyway leaves`, {
    skip,
    timeout: 60_000,
  }, async () => {
    const r = await running();
    try {
      const { page } = r;
      await leave(page, r.other);
      await asked(page).waitFor();
      await asked(page).getByText("Closing now stops it; what it is doing or hasn't saved is lost.").waitFor();
      await delay(300);
      assert.equal(await r.open(), r.ws, "nothing was switched");
      assert.deepEqual(
        r.ops.filter((op) => op === "release"),
        [],
        "Julia goes on",
      );

      await asked(page).getByRole("button", { name: "Keep open" }).click();
      await asked(page).waitFor({ state: "detached" });
      // the window works as before: another script opens, takes typing and saves it, and the run's output comes
      await page.getByRole("treeitem", { name: "b.jl" }).click();
      await page.locator(".cm-content").getByText("b = 2").click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type("kept = 3");
      await until(() => fs.readFileSync(path.join(r.ws, "b.jl"), "utf8").includes("kept = 3"), "nothing was saved");
      r.end();
      await page.locator(".cons .clines").getByText("done at last").waitFor();

      // and again with a run going, to answer the other way
      await page.getByRole("tab", { name: "a.jl" }).click();
      await page.locator(".cm-content").getByText("long = 1").waitFor();
    } finally {
      await r.close();
    }
  });

  test(`${way} during a run: Close anyway ends the run and asks nothing more`, { skip, timeout: 60_000 }, async () => {
    const r = await running();
    try {
      const { page } = r;
      await leave(page, r.other);
      await asked(page).getByRole("button", { name: "Close anyway" }).click();
      await until(async () => (await r.open()) === (way === "Close folder" ? null : r.other), "it never left");
      if (way === "Close folder")
        await page.getByRole("button", { name: "Connect to a hub…" }).or(page.locator(".start-card")).first().waitFor();
      else await page.getByRole("treeitem", { name: "a.jl" }).waitFor({ state: "detached" });
      await until(() => r.ops.includes("release"), "Julia was not let go");
      await delay(300);
      assert.deepEqual(r.leaveQuestions, [], "the reload asked too");
      // the page works: it isn't left inert
      assert.equal(await page.locator("#root[inert]").count(), 0);
    } finally {
      await r.close();
    }
  });
}

test("with unsaved typing and a run one question covers both: Cancel, Don't save, Save", {
  skip,
  timeout: 90_000,
}, async () => {
  for (const answer of ["Cancel", "Don't save", "Save"]) {
    const r = await running();
    try {
      const { page } = r;
      // the save on its way is held back, so that there is something unsaved to ask about
      let release = () => {};
      const saving = new Promise<void>((done) => {
        release = done;
      });
      await page.route(/\/api\/file\?/, async (route) => {
        if (route.request().method() === "PUT") await saving;
        await route.continue();
      });
      await page.getByRole("treeitem", { name: "b.jl" }).click();
      await page.locator(".cm-content").getByText("b = 2").click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type("mine = 4");
      await menu(page, "Close folder");
      const both = page.getByRole("dialog", { name: "Save changes to b.jl?" });
      await both
        .getByText("Your changes are lost if you don't save them. Closing now also stops what is running.")
        .waitFor();
      assert.equal(await r.open(), r.ws);
      if (answer === "Save") release();
      await both.getByRole("button", { name: new RegExp(`^${answer}`) }).click();
      if (answer === "Cancel") {
        await both.waitFor({ state: "detached" });
        release();
        assert.equal(await r.open(), r.ws);
        assert.deepEqual(
          r.ops.filter((op) => op === "release"),
          [],
        );
        await page.locator(".cm-content").getByText("mine = 4").waitFor();
        await page.locator(".cons .clines").getByText("running…").waitFor();
      } else {
        await until(async () => (await r.open()) === null, "it never left");
        // one question, and no other after it: neither the script's own nor the browser's
        assert.equal(await page.getByRole("dialog").count(), 0);
        assert.deepEqual(r.leaveQuestions, []);
        if (answer === "Don't save") release();
        else assert.match(fs.readFileSync(path.join(r.ws, "b.jl"), "utf8"), /mine = 4/);
      }
    } finally {
      await r.close();
    }
  }
});
