// guest.mjs: the picture of a shared hub with two guests (julix-share-a-hub-guest). Shots drives one browser only, so
// this signs Mei and Tomas in from two, per theme into a fresh share, and writes the raw picture and its marks
// beside julix-share-a-hub-guest.scene.toml, for `shots render` to draw. take.sh runs it.
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
const here = path.dirname(new URL(import.meta.url).pathname);
// run as shots runs a capture: `inhome node guest.mjs` in a copy's shell
const env = path.dirname(path.dirname(execFileSync("sh", ["-c", "command -v shots"]).toString().trim()));
const { chromium } = createRequire(path.join(env, "shots", "package.json"))("playwright-core");
const name = "julix-share-a-hub-guest",
  size = [1000, 700];
const home = process.env.HOME,
  hub = path.join(home, "guest-hub", "tank");

const share = async () => {
  rmSync(path.dirname(hub), { recursive: true, force: true });
  mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  writeFileSync(
    path.join(hub, ".paperboat/hub.toml"),
    'id = "h_tankshared"\nname = "tank"\nschema = 3\nauthor = "lab"\ncreated = "2026-11-17T13:00:00Z"\nkeep = "always"\n',
  );
  cpSync(path.join(here, "../tank/tank.jl"), path.join(hub, "tank.jl"));
  execFileSync("paperboat", ["hub", "add", hub], { stdio: "ignore" });
  const p = spawn("paperboat", ["share", hub, "--run-code"], { detached: true, stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  const info = await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error(`share did not start: ${out}`)), 120000);
    const read = (d) => {
      out += d;
      const url = /Shared hub (\S+)/.exec(out),
        code = /Developer code in (\S+)/.exec(out);
      if (url && code) {
        clearTimeout(t);
        ok({ url: url[1], code: code[1] });
      }
    };
    p.stdout.on("data", read);
    p.stderr.on("data", read);
  });
  return {
    ...info,
    stop: () => {
      process.kill(-p.pid, "SIGINT");
      return new Promise((ok) => p.once("exit", ok));
    },
  };
};

for (const theme of ["light", "dark"]) {
  const s = await share();
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.SHOTS_CHROME,
      args: ["--no-sandbox", "--hide-scrollbars", "--force-color-profile=srgb", "--font-render-hinting=none"],
    });
    const signIn = async (who) => {
      const context = await browser.newContext({
        viewport: { width: size[0], height: size[1] },
        deviceScaleFactor: 2,
        colorScheme: theme,
      });
      const page = await context.newPage();
      await page.goto(s.url);
      await page.fill("#code", readFileSync(s.code, "utf8").trim());
      await page.fill("#name", who);
      await page.click("button");
      // the hub page: its second card is Julix
      await page
        .getByRole("button", { name: "Open", exact: true })
        .or(page.getByRole("link", { name: "Open", exact: true }))
        .nth(1)
        .click({ timeout: 60000 });
      await page.getByText("tank.jl").first().click({ timeout: 60000 });
      await page.locator(".cm-content").waitFor({ timeout: 60000 });
      return page;
    };
    const mei = await signIn("Mei"),
      tomas = await signIn("Tomas");
    for (const label of ["Hide Files", "Hide Workspace"]) {
      const b = mei.locator(`[aria-label="${label}"]`);
      if (await b.count()) await b.click();
    }
    // Tomas puts the cursor at the end of the second cell and runs the script
    await tomas.locator(".cm-line", { hasText: "println(" }).click();
    await tomas.keyboard.press("End");
    await tomas.keyboard.press("F5");
    await mei.getByText("K = 4.97 cm").waitFor({ timeout: 300000 });
    await mei.waitForTimeout(3000);
    // the script and the REPL only; Tomas's mouse out of the script, so one tag with the name stays; nothing unread
    await tomas.mouse.move(size[0] - 5, size[1] - 5);
    await mei.locator('[aria-label^="Hide Figure"]').click();
    const bell = mei.locator('[aria-label^="Notifications"]');
    await bell.click();
    await mei.waitForTimeout(1000);
    await mei.keyboard.press("Escape");
    await mei.mouse.move(size[0] - 5, size[1] - 5);
    await mei.evaluate(() => document.activeElement?.blur());
    await mei.waitForTimeout(3000);
    const box = async (l) => {
      const r = await l.boundingBox();
      if (!r) throw new Error(`not visible: ${l}`);
      return r;
    };
    const disc = await box(mei.locator(".pb-person").first());
    const caret = await box(mei.locator(".pb-text-peer-caret").first());
    const ran = await box(mei.getByText("run tank.jl · Tomas").first());
    const who = await mei
      .getByText("run tank.jl · Tomas")
      .first()
      .evaluate((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getBoundingClientRect().right;
      });
    const marks = [
      [1, disc.x - 18, disc.y + disc.height / 2],
      [2, caret.x + 36, caret.y + caret.height / 2 + 20],
      [3, who + 60, ran.y + ran.height / 2],
    ].map(([n, x, y]) => ({ kind: "number", n: String(n), at: [x, y] }));
    await mei.screenshot({ path: path.join(here, "..", `${name}-${theme}.raw.png`) });
    writeFileSync(
      path.join(here, "..", `${name}-${theme}.marks.json`),
      JSON.stringify({ app: "julix", theme, size, url: s.url, runner: "page", marks, anchors: {} }, null, 1),
    );
  } finally {
    await browser?.close();
    await s.stop();
  }
}
