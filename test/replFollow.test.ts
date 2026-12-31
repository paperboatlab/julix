// Scrolled up in the REPL, the reader stays there while a script prints (paperboat-ui#1030): it went to the end at each
// printed line. A line typed at julia> is followed, wherever the lines were scrolled to. A stand-in paperboatd's Julia
// that prints; no Podman, no Julia. Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { quietCli, tempDir } from "./helpers.ts";

test("scrolled up, the REPL stays while a script prints; a typed line is followed", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-follow-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "println(1)\n");
  const d = await daemon(tmp);
  d.on.print = (code, cell) =>
    cell === "julix: warm-up"
      ? undefined
      : code.includes("long")
        ? Array.from({ length: 80 }, (_, i) => `row ${i}`).join("\n")
        : "a line more\n";
  const a = await startApp(ws, {
    tmp,
    bin: quietCli(path.join(tmp, "paperboat")),
    daemon: d.sock,
    eager: true,
    startedBefore: true,
  });
  try {
    const page = await a.page({ viewport: { width: 1280, height: 800 } });
    const field = page.getByRole("textbox", { name: "Julia expression" });
    const lines = page.locator(".cons .clines");
    const more = page.getByRole("button", { name: "More below" });
    const gap = () => lines.evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight);
    const atEnd = () =>
      page.waitForFunction(() => {
        const e = document.querySelector(".cons .clines") as HTMLElement;
        return e.scrollHeight - e.scrollTop - e.clientHeight < 2;
      });
    const enter = async (code: string) => {
      await field.fill(code);
      await field.press("Enter");
    };

    await page.getByRole("treeitem", { name: /^a\.jl/ }).dblclick();
    await enter("long = 1");
    await lines.getByText("row 79").waitFor();
    await atEnd();
    assert.equal(await more.count(), 0);

    await lines.evaluate((e) => {
      e.scrollTop = 100;
    });
    await page.keyboard.press("F5");
    await more.waitFor();
    await lines.getByText("a line more").waitFor({ state: "attached" });
    assert.equal(await lines.evaluate((e) => e.scrollTop), 100, "what was printed didn't take the reader away");

    await more.click();
    await atEnd();
    await more.waitFor({ state: "detached" });

    await lines.evaluate((e) => {
      e.scrollTop = 100;
    });
    await enter("k = 2");
    await lines.getByText("julia> k = 2").waitFor();
    await atEnd();
    assert.equal(await more.count(), 0);
    assert.ok((await gap()) < 2);
  } finally {
    await a.close();
    d.close();
  }
});
