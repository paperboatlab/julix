// A line typed in the REPL while Julia still starts (#367): Enter takes it, it shows as waiting and it runs once when
// Julia is ready, in the field that was there all along, which keeps what is typed next. A stand-in paperboatd whose
// Julia holds its warm-up back until the test lets it go; no Podman, no Julia. Needs the built page (npm run build) and
// a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { quietCli, tempDir } from "./helpers.ts";

const WAYS = {
  "with the mouse": async (page: Page) => {
    await page.getByRole("textbox", { name: "Julia expression" }).click();
  },
  "with the keys alone": async (page: Page) => {
    const field = page.getByRole("textbox", { name: "Julia expression" });
    await field.waitFor();
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      if (await field.evaluate((e) => e === document.activeElement)) return;
    }
    assert.fail("Tab never reached the field");
  },
};

for (const [how, reach] of Object.entries(WAYS)) {
  test(`a line typed while Julia starts is taken and runs once, ${how}`, { skip, timeout: 60_000 }, async () => {
    const tmp = tempDir("julix-typed-"),
      ws = path.join(tmp, "ws");
    fs.mkdirSync(ws);
    const d = await daemon(tmp);
    let ready = () => {};
    const starting = new Promise<Record<string, string>>((r) => {
      ready = () => r({});
    });
    let ran = 0;
    d.on.eval = (code, cell) => {
      if (cell === "julix: warm-up") return starting;
      if (code.includes("k = 2.5")) ran++;
      return undefined;
    };
    const a = await startApp(ws, {
      tmp,
      bin: quietCli(path.join(tmp, "paperboat")),
      daemon: d.sock,
      eager: true,
      startedBefore: true,
    });
    try {
      const page = await a.page({ viewport: { width: 1280, height: 800 } });
      await reach(page);
      const field = page.getByRole("textbox", { name: "Julia expression" });
      await field.evaluate((e) => e.setAttribute("data-typed-in", ""));
      await page.keyboard.type("k = 2.5");
      await page.keyboard.press("Enter");

      const repl = page.locator(".cons .clines");
      await repl.getByText("waiting for Julia to start…").waitFor({ timeout: 10_000 });
      await repl.getByText("k = 2.5").waitFor();
      assert.equal(await field.inputValue(), "");
      assert.equal(ran, 0, "nothing runs before Julia is ready");
      // the next line, not entered yet: it is still there when the start ends
      await page.keyboard.type("m = 1");

      ready();
      await repl.getByText("waiting for Julia to start…").waitFor({ state: "detached" });
      await page
        .getByRole("button", { name: "REPL", exact: true })
        .and(page.locator('[aria-description="1 run"]'))
        .waitFor();
      for (const end = Date.now() + 10_000; !ran; await new Promise((r) => setTimeout(r, 20)))
        assert.ok(Date.now() < end, "the line never ran");
      await new Promise((r) => setTimeout(r, 300));
      assert.equal(ran, 1);
      // the field was not redrawn under the person: the one typed in, with what it held, still focused
      assert.equal(await page.locator("[data-typed-in]:focus").inputValue(), "m = 1");
    } finally {
      await a.close();
      d.close();
    }
  });
}
