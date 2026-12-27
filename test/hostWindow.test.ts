// The host's own window while `paperboat share` shares its hub (server/hostShare.ts, client/useHostLive.ts), in a
// browser, with a real share: this checkout's Julix as the host's server, and guests who sign in at the share. Run as
// test/gateway.test.ts is (scripts/fetch-gateway.sh). The host's runs go to a stand-in paperboatd (test/daemon.ts).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import type { Page } from "playwright-core";
import { launch, skip } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";
import { gateway, share } from "./shareGateway.ts";

const options = { skip: skip || !gateway, timeout: 240000 };
const script = "main.jl";
const start = "# one\n\n# two\n\n# three\n";

/** Waits till `done` says so; fails with what `now` says. */
async function until(done: () => boolean | Promise<boolean>, now: () => unknown) {
  for (const end = Date.now() + 20000; !(await done()); await delay(50))
    if (Date.now() > end) assert.fail(String(await now()));
}
/** The script as a page's editor shows it. */
const shown = async (p: Page) => (await p.locator(".ed .cm-content .cm-line").allTextContents()).join("\n");
const shows = (p: Page, text: string) =>
  until(
    async () => (await shown(p)) === text,
    () => shown(p),
  );
/** Typed at the end of line `line` (from 0). */
async function type(p: Page, line: number, words: string) {
  await p.locator(".ed .cm-line").nth(line).click();
  await p.keyboard.press("End");
  await p.keyboard.type(words, { delay: 20 });
}
/** The host's page says it is on the hub: its editor is on the share's copy. */
const onShare = (p: Page) =>
  p.waitForResponse((r) => r.url().endsWith("/api/live/workspace") && r.status() === 200, { timeout: 20000 });

/** A hub of one script, and what shares and opens it. */
async function hub(t: TestContext) {
  execFileSync("scripts/sandbox.sh", ["--check"]);
  const runtime = process.env.PAPERBOAT_RUNTIME_DIR,
    home = process.env.PAPERBOAT_HOME!;
  const root = tempDir("hub-"),
    tmp = tempDir("host-"),
    id = crypto.randomUUID();
  fs.mkdirSync(path.join(root, ".paperboat"));
  fs.writeFileSync(path.join(root, ".paperboat", "hub.toml"), `schema = 3\nname = "Test"\nid = "${id}"\n`);
  fs.appendFileSync(
    path.join(home, "hubs.toml"),
    `\n[[hub]]\nid = "${id}"\npath = ${JSON.stringify(root)}\nplace = "local"\n`,
  );
  fs.writeFileSync(path.join(root, script), start);
  const codes = await import(pathToFileURL(path.join(home, "apps/malachite/server/shareCode.ts")).href);
  const paperboatd = await daemon(tmp);
  const browser = await launch();
  const errors: string[] = [],
    shares: Awaited<ReturnType<typeof share>>[] = [];
  let server: Awaited<ReturnType<typeof startServer>> | undefined;
  t.after(async () => {
    await browser.close();
    await server?.close();
    for (const s of shares) {
      if (s.child.exitCode === null && s.child.signalCode === null) s.child.kill();
      await s.exited;
    }
    paperboatd.close();
    fs.rmSync(codes.codeFile(root), { force: true });
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
    assert.deepEqual(errors, []);
  });
  async function page() {
    const p = await (await browser.newContext()).newPage();
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => errors.push(e.message));
    return p;
  }
  return {
    root,
    paperboatd,
    file: (name = script) => fs.readFileSync(path.join(root, name), "utf8"),
    async share() {
      for (let again = 0; ; again++) {
        const gate = await share(root, false);
        shares.push(gate);
        for (let i = 0; i < 180 && gate.child.exitCode === null; i++) {
          const access = await fetch(`${gate.origin}/h/${id}/julix/access`).catch(() => null);
          if (access?.status === 401) return { ...gate, base: `${gate.origin}/h/${id}` };
          await delay(100);
        }
        await delay(100); // what it said last may still be in the pipe
        if (!gate.taken() || again > 3) throw Error("Gateway failed to start");
      }
    },
    /** The host's own window: this checkout's Julix on the hub. */
    async host() {
      server = await startServer(root, {
        tmp,
        home: false,
        daemon: paperboatd.sock,
        env: { PAPERBOAT_RUNTIME_DIR: runtime },
      });
      const p = await page();
      await p.goto(`${server.url}?open=${script}`);
      await p.locator(".ed .cm-content").waitFor();
      return p;
    },
    async guest(gate: { base: string }, name: string) {
      const p = await page();
      await p.goto(`${gate.base}/julix/?open=${script}`);
      await p.locator("input[name=name]").fill(name);
      await p.locator("input[name=code]").fill(codes.readCode(root));
      await p.locator("input[name=code]").press("Enter");
      await p.locator(".ed .cm-content").waitFor();
      return p;
    },
  };
}

const refuseSaves = (p: Page) =>
  p.route("**/api/file*", (route) => (route.request().method() === "PUT" ? route.abort() : route.fallback()));

test("all type at once: the windows and the file end the same, with everybody's caret and name", options, async (t) => {
  const w = await hub(t);
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await live;
  await Promise.all([
    type(host, 0, " the host writes this line, all of it"),
    type(rae, 2, " Rae writes this line, all of it"),
    type(sam, 4, " Sam writes this line, all of it"),
  ]);
  const whole =
    "# one the host writes this line, all of it\n\n# two Rae writes this line, all of it\n\n# three Sam writes this line, all of it\n";
  for (const p of [host, rae, sam]) await shows(p, whole);
  await until(
    () => w.file() === whole,
    () => w.file(),
  );

  const names = (p: Page) =>
    p.locator(".pb-text-peer-caret").evaluateAll((all) => all.map((e) => e.getAttribute("data-name") ?? "").sort());
  await until(
    async () => (await names(host)).join() === "Rae,Sam",
    () => names(host),
  );
  await until(
    async () => (await names(rae)).length === 2 && (await names(sam)).length === 2,
    () => names(rae),
  );
  // the guests see the host under one name
  const [hosted] = (await names(rae)).filter((n) => n !== "Sam");
  assert.ok(hosted);
  assert.deepEqual((await names(sam)).sort(), ["Rae", hosted].sort());

  // the host's undo takes back the host's own words only, in every window
  for (let i = 0; i < 40 && (await shown(host)).split("\n")[0] !== "# one"; i++) await host.keyboard.press("Control+z");
  const undone = whole.replace(" the host writes this line, all of it", "");
  for (const p of [host, rae, sam]) await shows(p, undone);
  await until(
    () => w.file() === undone,
    () => w.file(),
  );
});

test("open first with unsaved text, then the share starts: the text goes into the share's copy", options, async (t) => {
  const w = await hub(t);
  const host = await w.host();
  await refuseSaves(host); // what is typed stays unsaved
  await type(host, 0, " unsaved as the share started");
  assert.equal(w.file(), start);
  const gate = await w.share();
  const then = start.replace("# one", "# one unsaved as the share started");
  await until(
    () => w.file() === then,
    () => w.file(),
  );
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await shows(rae, then);
  await shows(sam, then);
  await type(host, 2, " and typed on");
  const whole = then.replace("# two", "# two and typed on");
  for (const p of [rae, sam, host]) await shows(p, whole);
  await until(
    () => w.file() === whole,
    () => w.file(),
  );
  assert.equal(await host.getByRole("button", { name: "Keep mine" }).count(), 0);
});

test("the share runs first, then the host opens Julix: each sees the other's words", options, async (t) => {
  const w = await hub(t);
  const gate = await w.share();
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await type(rae, 0, " before the host came");
  await type(sam, 4, " and Sam too");
  const before = start.replace("# one", "# one before the host came").replace("# three", "# three and Sam too");
  await until(
    () => w.file() === before,
    () => w.file(),
  );
  const host = await w.host();
  await onShare(host);
  await type(host, 2, " then the host");
  const whole = before.replace("# two", "# two then the host");
  for (const p of [rae, sam, host]) await shows(p, whole);
  await until(
    () => w.file() === whole,
    () => w.file(),
  );
});

test("both changed one line before the host's editor was on the share's copy: the page asks", options, async (t) => {
  const w = await hub(t);
  const host = await w.host();
  await refuseSaves(host);
  // the page's stream at the share is held back, so that a guest types first
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await host.route("**/api/live/events*", async (route) => {
    await held;
    await route.continue();
  });
  await type(host, 0, " by the host");
  const gate = await w.share();
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await type(rae, 0, " by Rae");
  await until(
    () => w.file().startsWith("# one by Rae"),
    () => w.file(),
  );
  await host.unroute("**/api/file*");
  release();
  await host.getByRole("button", { name: "Keep mine" }).click();
  const mine = start.replace("# one", "# one by the host");
  await until(
    () => w.file() === mine,
    () => w.file(),
  );
  for (const p of [rae, sam, host]) await shows(p, mine);
  // and the host is on the share's copy from then on
  await type(rae, 2, " seen by all");
  for (const p of [sam, host]) await shows(p, mine.replace("# two", "# two seen by all"));
});

for (const signal of ["SIGTERM", "SIGKILL"] as const)
  test(
    `the share is ${signal === "SIGKILL" ? "killed" : "stopped"} while the host types: no word of the host is missing`,
    options,
    async (t) => {
      const w = await hub(t);
      const gate = await w.share();
      const host = await w.host();
      const live = onShare(host);
      const rae = await w.guest(gate, "Rae"),
        sam = await w.guest(gate, "Sam");
      await live;
      await type(rae, 4, " from Rae");
      await type(sam, 2, " from Sam");
      const theirs = start.replace("# three", "# three from Rae").replace("# two", "# two from Sam");
      await shows(host, theirs);
      const words = Array.from({ length: 60 }, (_, i) => ` w${i}`).join("");
      const typing = type(host, 0, words);
      await delay(1500);
      gate.child.kill(signal);
      await typing;
      const whole = theirs.replace("# one", `# one${words}`);
      await until(
        async () => (await shown(host)) === whole && w.file() === whole,
        async () => `shown:\n${await shown(host)}\nfile:\n${w.file()}`,
      );
      await gate.exited;
      assert.equal(await host.getByRole("button", { name: "Keep mine" }).count(), 0);
      // the page saves the script itself again
      await type(host, 2, " after the share");
      const after = whole.replace("from Sam", "from Sam after the share");
      await until(
        () => w.file() === after,
        () => w.file(),
      );
      // and goes on the copy of a share that starts again
      const again = await w.share();
      const back = onShare(host);
      const kim = await w.guest(again, "Kim");
      await back;
      await type(kim, 4, " and Kim");
      await shows(host, after.replace("from Rae", "from Rae and Kim"));
    },
  );

test("the host renames the open file: a guest's next word is in the renamed one", options, async (t) => {
  const w = await hub(t);
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await live;
  await host.getByRole("treeitem", { name: /main\.jl/ }).focus();
  await host.keyboard.press("F2");
  const ask = host.getByRole("dialog", { name: "Rename" });
  await ask.locator("input").fill("renamed.jl");
  await host.keyboard.press("Enter");
  await until(
    () => fs.existsSync(path.join(w.root, "renamed.jl")),
    () => fs.readdirSync(w.root),
  );
  await type(rae, 2, " after the rename");
  const next = start.replace("# two", "# two after the rename");
  await until(
    () => fs.existsSync(path.join(w.root, "renamed.jl")) && w.file("renamed.jl") === next,
    () => fs.readdirSync(w.root),
  );
  assert.ok(!fs.existsSync(path.join(w.root, script)));
  for (const p of [sam, host]) await shows(p, next);
  // the host's editor is still on the share's copy
  await type(host, 4, " and the host");
  const whole = next.replace("# three", "# three and the host");
  for (const p of [rae, sam]) await shows(p, whole);
  await until(
    () => w.file("renamed.jl") === whole,
    () => w.file("renamed.jl"),
  );
  assert.ok(!fs.existsSync(path.join(w.root, script)));
});

test("a guest trashes the open file and brings it back: the host is on the share's copy again", options, async (t) => {
  const w = await hub(t);
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await live;
  await type(host, 0, " by the host");
  const whole = start.replace("# one", "# one by the host");
  for (const p of [rae, sam]) await shows(p, whole);
  await until(
    () => w.file() === whole,
    () => w.file(),
  );
  const left = onShare(host); // the last it says of its place there
  await rae.getByRole("treeitem", { name: /main\.jl/ }).focus();
  await rae.keyboard.press("Delete");
  await left;
  // the host's page, which typed nothing that isn't in the file, leaves it in the trash
  await delay(2000);
  assert.ok(!fs.existsSync(path.join(w.root, script)));
  const back = onShare(host);
  await rae.getByRole("button", { name: "Undo", exact: true }).click();
  await back;
  // so it comes back under its own name
  assert.deepEqual(fs.readdirSync(w.root).sort(), [".paperboat", script]);
  await shows(rae, whole);
  await type(rae, 2, " after the restore");
  const next = whole.replace("# two", "# two after the restore");
  for (const p of [rae, host, sam]) await shows(p, next);
  await type(host, 4, " and the host");
  for (const p of [rae, sam]) await shows(p, next.replace("# three", "# three and the host"));
  assert.ok((await host.locator(".pb-text-peer-caret").count()) > 0);
});

test("without --run-code the host runs what is typed, and a guest can't run", options, async (t) => {
  const w = await hub(t);
  const ran: string[] = [];
  w.paperboatd.on.print = (code) => {
    ran.push(code);
    return code.includes("answer = 42") ? "ran on the host\n" : undefined;
  };
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await live;
  await type(host, 1, "answer = 42");
  await host.keyboard.press("F5");
  await host.locator(".crun pre").filter({ hasText: "ran on the host" }).waitFor();
  const typed = start.replace("# one\n", "# one\nanswer = 42");
  for (const p of [rae, sam]) await shows(p, typed);
  await until(
    () => w.file() === typed,
    () => w.file(),
  );

  for (const p of [rae, sam]) assert.ok(await p.getByLabel("Julia expression").isDisabled());
  const runs = ran.length;
  await rae.locator(".ed .cm-content").focus();
  await rae.keyboard.press("F5");
  const asked = await rae.request.post(`${gate.base}/julix/api/run`, {
    headers: { origin: gate.origin },
    data: { kind: "console", code: "1" },
  });
  assert.equal(asked.status(), 403);
  await delay(500);
  assert.equal(ran.length, runs);
});
