// End to end in a browser against the real paperboatd and Julia (#95): the run notch runs a script, interrupts a run
// and steers a debug run (pause at a breakpoint, step, continue), and its key at rest says each. The bar has no Run
// key and the editor no debug dock. Needs paperboatd (in a sandbox: scripts/sandbox.sh), the built page (npm run
// build) and a Chrome or Chromium (set CHROME, or have one where Linux keeps it); skipped without them.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { serve } from "../server/main.ts";

const daemon = process.env.PAPERBOATD ?? (process.env.PATH ?? "").split(path.delimiter).map((d) => path.join(d, "paperboatd")).find((p) => fs.existsSync(p));
if (daemon) execFileSync(new URL("../scripts/sandbox.sh", import.meta.url).pathname, ["--check"], { stdio: "inherit" });
// the browser itself, not a wrapper script that outlives close() (Fedora's /usr/bin/chromium-browser)
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/lib64/chromium-browser/chromium-browser", "/usr/lib/chromium/chromium", "/usr/bin/chromium"].find((p) => p && fs.existsSync(p));
const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));
const skip = process.platform !== "linux" ? "Linux only" : !daemon ? "no paperboatd" : !built ? "no dist/ (npm run build)" : !chrome && "no Chrome (set CHROME)";

const SCRIPT = "x = 0\nfor i in 1:3\n    global x += i\nend\ny = 10x\n";
// a loop that allocates, so Julia usually takes the interrupt in it (a sleep's interrupt is paperboat's item 71)
const SLOW = "n = 0.0\nt = time()\nwhile time() - t < 120\n    global n = rand()\nend\n";

test("the run notch runs, interrupts and steers a debug run (#95)", { skip, timeout: 900_000 }, async () => {
  const ws = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-notch-")));
  fs.writeFileSync(path.join(ws, "a.jl"), SCRIPT);
  fs.writeFileSync(path.join(ws, "slow.jl"), SLOW);
  const { server, ready } = serve(ws, 0);
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    const peek = page.locator(".notch-peek");
    const notch = page.locator(".notch");
    const key = (name: RegExp) => notch.getByRole("button", { name });
    const titled = (t: string) => notch.locator(`button[title^="${t}"]`);
    const openScript = async (name: string) => {
      await page.getByRole("treeitem", { name: new RegExp(name.replace(".", "\\.")) }).first().click();
      await page.locator(".cm-content").filter({ hasText: name === "a.jl" ? "global x" : "rand()" }).waitFor();
    };
    const open = async () => {   // Ctrl . (Kernel › Run controls) opens it with focus in; again closes it
      if (await notch.getAttribute("data-open") === null) await page.keyboard.press("Control+.");
      await notch.and(page.locator("[data-open]")).waitFor();
    };

    // the runner is the notch now: no Run key in the bar, no dock over the editor
    assert.equal(await page.locator("header.bar .key.primary").count(), 0);
    await openScript("a.jl");
    await page.waitForFunction(() => !/starting|precompiling/.test(document.querySelector(".notch-peek")?.textContent ?? ""), null, { timeout: 600_000 });

    // Run: the script's result in the console; at rest, ✓ and the run's time
    await open();
    await titled("Run a.jl").click();
    await page.locator(".cbody pre", { hasText: /^60$/ }).waitFor({ timeout: 300_000 });
    await page.waitForFunction(() => /^\d+\.\d s$/.test(document.querySelector(".notch-peek")?.textContent?.trim() ?? ""));
    assert.equal(await peek.locator(".pb-icon").count(), 1);

    // Interrupt: a run going shows the ring and its time; Interrupt stops it, ■ where it stopped, and Julia goes on
    await openScript("slow.jl");
    await open();
    await titled("Run slow.jl").click();
    await peek.locator(".notch-ring").waitFor({ timeout: 120_000 });
    await open();
    await titled("Interrupt").click();
    // the run ends: on the interrupt (■ and its time), or, when Julia doesn't take it within the grace, on the session's
    // restart (⚠, the runtime ended): which is the runtime's (paperboat), the notch says either
    await peek.locator(".notch-ring").waitFor({ state: "detached", timeout: 60_000 });
    const after = (await peek.innerText()).trim();
    const tookIt = await page.locator(".cbody pre.er", { hasText: "InterruptException" }).count();
    if (tookIt) assert.match(after, /^\d+\.\d s$/);
    else assert.equal(await peek.locator(".notch-key.danger").count(), 1, `interrupted: ${after}`);
    await page.locator(".cin input").fill("1 + 1");
    await page.locator(".cin input").press("Enter");
    await page.locator(".cbody pre", { hasText: /^2$/ }).waitFor({ timeout: 60_000 });

    // Debug: a breakpoint at line 3 (F9), Ctrl F5; the run pauses there, the notch opens on it with the debugger's
    // keys and the line; Step over moves the line; F9 takes the breakpoint off and Continue runs it to its end
    await openScript("a.jl");
    await page.locator(".cm-line").nth(2).click();
    await page.keyboard.press("F9");
    await page.keyboard.press("Control+F5");
    await page.waitForFunction(() => document.querySelector(".notch-peek")?.textContent?.trim() === "line 3", null, { timeout: 120_000 });
    await notch.and(page.locator("[data-open]")).waitFor();   // it opened on the pause
    assert.match(await notch.locator(".rn-at").innerText(), /^a\.jl:3/);
    assert.equal(await page.locator(".debug-dock").count(), 0);
    // the Debug tab's locals: x is 0 at the first stop; Step over runs `global x += i` (the loop may stop at 3 again)
    const x = page.locator(".dbg .drow").filter({ has: page.locator("b", { hasText: /^x$/ }) }).locator("span");
    await x.filter({ hasText: /^0$/ }).waitFor();
    await key(/^Step over/).click();
    await x.filter({ hasText: /^1$/ }).waitFor({ timeout: 60_000 });
    assert.match(await peek.innerText(), /^line \d+$/);
    await page.locator(".cm-line").nth(2).click();
    await page.keyboard.press("F9");
    await open();
    await titled("Continue").click();
    await page.waitForFunction(() => /^\d+\.\d s$/.test(document.querySelector(".notch-peek")?.textContent?.trim() ?? ""), null, { timeout: 60_000 });
    await page.locator(".cin input").fill("y");
    await page.locator(".cin input").press("Enter");
    await page.locator(".cbody pre", { hasText: /^60$/ }).nth(1).waitFor({ timeout: 60_000 });
  } finally {
    await browser.close();
    server.closeAllConnections();   // the page's /events stream
    server.close();
    fs.rmSync(ws, { recursive: true, force: true });
  }
});
