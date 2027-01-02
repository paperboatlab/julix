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
import { Folder } from "../server/folder.ts";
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
/** ` w0 w1 …`, `n` words. */
const numbered = (n: number) => Array.from({ length: n }, (_, i) => ` w${i}`).join("");
/** Puts the cursor at the end of line `line` (from 0) and marks the editor, to tell later that it is the same one. */
async function cursorOn(p: Page, line: number) {
  await p.locator(".ed .cm-line").nth(line).click();
  await p.keyboard.press("End");
  await p.locator(".ed .cm-content").evaluate((e: HTMLElement & { seen?: boolean }) => {
    e.seen = true;
  });
}
/** Whether the editor is the one `cursorOn` marked, and still has the keys. */
const kept = (p: Page) =>
  p.locator(".ed .cm-content").evaluate((e: HTMLElement & { seen?: boolean }) => ({
    same: !!e.seen,
    focused: document.activeElement === e,
  }));
/** A row of Files by its path: by name, a file the share is writing (`main.jl.<random>.tmp`) may match too. */
const row = (p: Page, path: string) => p.locator(`[role=treeitem][data-path="${path}"]`);
/** In Files, as a person does. */
async function rename(p: Page, from: string, to: string) {
  await row(p, from).focus();
  await p.keyboard.press("F2");
  const ask = p.getByRole("dialog", { name: "Rename" });
  await ask.locator("input").fill(to);
  await p.keyboard.press("Enter");
}
async function trash(p: Page) {
  await row(p, script).focus();
  await p.keyboard.press("Delete");
}
/** The line over a script that is in the trash. */
const inTrash = (p: Page) => p.locator(".file-strip").filter({ hasText: "Moved to the trash" });
const restore = (p: Page) => inTrash(p).getByRole("button", { name: "Restore" }).click();
/** The line over a script that is neither there nor in the trash. */
const nowhere = (p: Page) => p.locator(".file-strip").filter({ hasText: "no longer there" });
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
  // the hub lists Julix's two packages, so that no run first installs them with `paperboat`: minutes on a new computer
  const none = "00000000-0000-0000-0000-000000000000";
  fs.writeFileSync(path.join(root, "Project.toml"), `[deps]\nJulixBase = "${none}"\nJulixPlot = "${none}"\n`);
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
    scripts: () =>
      fs
        .readdirSync(root)
        .filter((f) => f.endsWith(".jl"))
        .sort(),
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
    /** The host's own window: this checkout's Julix on the hub. `before` is done to its page before it loads. */
    async host(before?: (p: Page) => Promise<unknown>) {
      server = await startServer(root, {
        tmp,
        home: false,
        daemon: paperboatd.sock,
        env: { PAPERBOAT_RUNTIME_DIR: runtime },
      });
      const p = await page();
      await before?.(p);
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

test("the share is told before the host's page has drawn: its editor goes on it all the same", options, async (t) => {
  const w = await hub(t);
  await w.share();
  // the page draws once it has its settings, and its event stream is open before that
  const host = await w.host((p) =>
    p.route("**/api/settings", async (route) => {
      await delay(2000);
      await route.fallback();
    }),
  );
  await onShare(host);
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
  await host.routeWebSocket("**/api/live/events*", async (ws) => {
    await held;
    ws.connectToServer();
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
      const words = numbered(60);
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

test("the host renames the open file while a guest types: the guest goes on in the renamed one", options, async (t) => {
  const w = await hub(t);
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  const rae = await w.guest(gate, "Rae"),
    sam = await w.guest(gate, "Sam");
  await live;
  await cursorOn(rae, 2);
  const words = numbered(60);
  const typing = rae.keyboard.type(words, { delay: 20 });
  await delay(500);
  await rename(host, script, "renamed.jl");
  await typing;
  assert.deepEqual(await kept(rae), { same: true, focused: true });
  const next = start.replace("# two", `# two${words}`);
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

test(
  "a guest renames the script while the host types: the host's editor stays, with every word",
  options,
  async (t) => {
    const w = await hub(t);
    fs.writeFileSync(path.join(w.root, "other.jl"), "# other\n");
    const gate = await w.share();
    const host = await w.host();
    const live = onShare(host);
    const rae = await w.guest(gate, "Rae");
    await live;
    await cursorOn(host, 2);
    const words = numbered(60);
    const typing = host.keyboard.type(words, { delay: 20 });
    await delay(500);
    await rename(rae, script, "renamed.jl");
    await typing;
    assert.deepEqual(await kept(host), { same: true, focused: true });
    const whole = start.replace("# two", `# two${words}`);
    for (const p of [host, rae]) await shows(p, whole);
    await until(
      () => fs.existsSync(path.join(w.root, "renamed.jl")) && w.file("renamed.jl") === whole,
      () => w.scripts(),
    );
    assert.deepEqual(w.scripts(), ["other.jl", "renamed.jl"]);
    // its undo is kept under the new name, also while another script shows
    await row(host, "other.jl").click();
    await shows(host, "# other\n");
    await host.getByRole("tab", { name: /renamed\.jl/ }).click();
    await shows(host, whole);
    await host.locator(".ed .cm-content").focus();
    for (let i = 0; i < 80 && (await shown(host)) !== start; i++) await host.keyboard.press("Control+z");
    await shows(rae, start);
  },
);

test(
  "a guest trashes the script while the host types: a line says so, nothing is written till Restore",
  options,
  async (t) => {
    const w = await hub(t);
    fs.writeFileSync(path.join(w.root, "other.jl"), "# other\n");
    const gate = await w.share();
    const host = await w.host();
    const live = onShare(host);
    const rae = await w.guest(gate, "Rae"),
      sam = await w.guest(gate, "Sam");
    await live;
    await cursorOn(host, 2);
    const words = " typed as it goes to the trash";
    const typing = host.keyboard.type(words, { delay: 100 });
    await delay(600);
    await trash(rae);
    await typing;
    await inTrash(host).waitFor();
    await inTrash(sam).waitFor();
    await type(host, 4, " and after");
    const mine = start.replace("# two", `# two${words}`).replace("# three", "# three and after");
    await shows(host, mine);
    await delay(2000); // longer than a save waits
    assert.deepEqual(w.scripts(), ["other.jl"]);
    // away to another script and back: the line and the words are still there
    await row(host, "other.jl").click();
    await shows(host, "# other\n");
    assert.equal(await inTrash(host).count(), 0);
    await host.getByRole("tab", { name: /main\.jl/ }).click();
    await inTrash(host).waitFor();
    await shows(host, mine);
    await delay(1500);
    assert.deepEqual(w.scripts(), ["other.jl"]);
    const back = onShare(host);
    back.catch(() => {}); // awaited once the file is right, which says more when it isn't
    await restore(host);
    await until(
      () => w.scripts().includes(script) && w.file() === mine,
      // a question the page asks holds its words back
      async () =>
        `${await host.getByRole("dialog").allInnerTexts()}\n${w.scripts()}\n${w.scripts().includes(script) && w.file()}`,
    );
    await back;
    assert.equal(await inTrash(host).count(), 0);
    await shows(sam, mine);
    assert.equal(await inTrash(sam).count(), 0);
    // one file of the script, and the host is on the share's copy again
    assert.deepEqual(w.scripts(), [script, "other.jl"]);
    await type(sam, 0, " seen by the host");
    await shows(host, mine.replace("# one", "# one seen by the host"));
  },
);

// A letter the share takes just as the file goes to the trash can't be written: the live copy has it and the file
// doesn't. Here the file is read-only, which keeps the share from writing it and lets it go to the trash.
for (const read of ["before", "after"] as const)
  test(
    `a letter the share couldn't write as the script went to the trash: the host, reading it ${read} the share writes it, is asked nothing`,
    options,
    async (t) => {
      const w = await hub(t);
      const gate = await w.share();
      const host = await w.host();
      const live = onShare(host);
      const rae = await w.guest(gate, "Rae");
      await live;
      // a word that is written first, as the words of somebody who goes on typing are
      await type(host, 2, " one");
      const saved = start.replace("# two", "# two one");
      await until(
        () => w.file() === saved,
        () => w.file(),
      );
      // read-only for the moment: the share takes the next letter and can't write it
      fs.chmodSync(path.join(w.root, script), 0o444);
      await host.keyboard.type("x");
      const written = start.replace("# two", "# two onex");
      await shows(rae, written);
      // another program takes it: Julix's own Delete waits till the file is written
      const folder = new Folder(w.root, { hub: true }),
        kept = folder.inTrash(folder.trash(script).id, script);
      // the letter never got into the file
      assert.equal(fs.readFileSync(kept, "utf8"), saved);
      fs.chmodSync(kept, 0o644);
      await inTrash(host).waitFor();
      await inTrash(rae).waitFor();
      // on the same line: merged over the file alone, the share's letter would be somebody else's change to it
      await type(host, 2, " and after");
      const mine = start.replace("# two", "# two onex and after");
      await shows(host, mine);
      // the page's read of the restored file waits till the share has written its letter into it
      let held = read === "after";
      await host.route(
        (url) => url.pathname === "/api/file",
        async (route) => {
          if (held)
            await until(
              () => !held || (w.scripts().includes(script) && w.file() === written),
              () => w.scripts(),
            );
          held = false;
          await route.continue();
        },
      );
      const back = onShare(host);
      back.catch(() => {}); // awaited once the file is right, which says more when it isn't
      await restore(host);
      await until(
        () => w.scripts().includes(script) && w.file() === mine,
        // a question the page asks holds its words back
        async () => `${await host.getByRole("dialog").allInnerTexts()}\n${w.scripts().includes(script) && w.file()}`,
      );
      await back;
      assert.equal(await host.getByRole("dialog").count(), 0);
      await shows(rae, mine);
      await type(rae, 0, " seen by the host");
      await shows(host, mine.replace("# one", "# one seen by the host"));
    },
  );

// Restore reads the script, and the change on disk asks for it again. The later answer may hold the file as it was when
// the page took the share's copy and sent it what was typed meanwhile.
test(
  "an older read of the restored script, answered once the page is on the share's copy, takes no words",
  options,
  async (t) => {
    const w = await hub(t);
    const gate = await w.share();
    const host = await w.host();
    const live = onShare(host);
    const rae = await w.guest(gate, "Rae");
    await live;
    await trash(rae);
    await inTrash(host).waitFor();
    await type(host, 2, " typed in the trash");
    const mine = start.replace("# two", "# two typed in the trash");
    await shows(host, mine);
    // the first read is answered once the second is asked for; the second with what the file holds then, without those
    // words, and only once they are in it
    let reads = 0;
    let second = () => {},
      answer = () => {};
    const asked = new Promise<void>((resolve) => {
        second = resolve;
      }),
      wordsIn = new Promise<void>((resolve) => {
        answer = resolve;
      });
    await host.route(
      (url) => url.pathname === "/api/file",
      async (route) => {
        const read = route.request().method() === "GET" ? ++reads : 0;
        if (read === 1) await Promise.race([asked, delay(5000)]);
        if (read !== 2) return route.continue();
        const response = await route.fetch();
        second();
        await wordsIn;
        await route.fulfill({ response });
      },
    );
    await restore(host);
    await until(
      () => w.scripts().includes(script) && w.file() === mine,
      () => `${w.scripts()}\n${w.scripts().includes(script) && w.file()}`,
    );
    assert.ok(reads > 1, "the script was read once: the case didn't happen");
    answer();
    await delay(1500);
    await shows(host, mine);
    assert.equal(w.file(), mine);
  },
);

for (const when of ["after", "before"] as const)
  test(
    `the share ends ${when} the host's page hears that the script is in the trash: nothing written till Restore`,
    options,
    async (t) => {
      const w = await hub(t);
      const gate = await w.share();
      const host = await w.host();
      const live = onShare(host);
      const rae = await w.guest(gate, "Rae");
      await live;
      await type(host, 0, " h1");
      const written = start.replace("# one", "# one h1");
      await until(
        () => w.file() === written,
        () => w.file(),
      );
      await trash(rae);
      await until(
        () => !w.scripts().length,
        () => w.scripts(),
      );
      if (when === "after") await inTrash(host).waitFor();
      gate.child.kill("SIGKILL");
      await gate.exited;
      await inTrash(host).waitFor();
      await type(host, 2, " typed without a share");
      await delay(2000);
      assert.deepEqual(w.scripts(), []);
      const mine = written.replace("# two", "# two typed without a share");
      await shows(host, mine);
      await restore(host);
      await until(
        () => w.scripts().includes(script) && w.file() === mine,
        () => `${w.scripts()}\n${w.scripts().includes(script) && w.file()}`,
      );
      assert.equal(await inTrash(host).count(), 0);
      assert.deepEqual(w.scripts(), [script]);
      await type(host, 4, " and on");
      await until(
        () => w.file() === mine.replace("# three", "# three and on"),
        () => w.file(),
      );
    },
  );

// The share ends without having said where the script is, with another of its name in the trash from an hour before.
for (const trashed of [false, true])
  test(
    trashed
      ? "a script trashed behind the share's back: Restore brings that one, not an older one of its name"
      : "a script deleted outside the apps: an older one of its name in the trash isn't offered",
    options,
    async (t) => {
      const w = await hub(t),
        folder = new Folder(w.root, { hub: true }),
        file = path.join(w.root, script);
      fs.writeFileSync(file, "# another script of this name\n");
      folder.trash(script, undefined, new Date(Date.now() - 3_600_000));
      fs.writeFileSync(file, start);
      const gate = await w.share();
      const host = await w.host();
      await onShare(host);
      await type(host, 0, " h1");
      const written = start.replace("# one", "# one h1");
      await until(
        () => w.file() === written,
        () => w.file(),
      );
      if (trashed) folder.trash(script);
      else fs.rmSync(file);
      gate.child.kill("SIGKILL");
      await gate.exited;
      if (trashed) {
        await restore(host);
        await until(
          () => w.scripts().includes(script) && w.file() === written,
          () => `${w.scripts()}\n${w.scripts().includes(script) && w.file()}`,
        );
      } else {
        await nowhere(host).waitFor();
        assert.equal(await host.getByRole("button", { name: "Restore" }).count(), 0);
        assert.deepEqual(w.scripts(), []);
      }
    },
  );

test("the host reloads with words typed on a script in the trash: asked first, nothing written", options, async (t) => {
  const w = await hub(t);
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  const rae = await w.guest(gate, "Rae");
  await live;
  await type(host, 0, " h1");
  const written = start.replace("# one", "# one h1");
  await until(
    () => w.file() === written,
    () => w.file(),
  );
  await trash(rae);
  await inTrash(host).waitFor();
  await type(host, 2, " never written");
  const asked: string[] = [];
  host.on("dialog", (d) => {
    asked.push(d.type());
    void d.accept();
  });
  await host.reload();
  await host.locator(".ed").waitFor();
  await delay(1500);
  assert.deepEqual(asked, ["beforeunload"]);
  assert.deepEqual(w.scripts(), []);
  await rae.getByRole("button", { name: "Undo", exact: true }).click();
  await until(
    () => w.scripts().includes(script),
    () => w.scripts(),
  );
  await delay(1500);
  assert.equal(w.file(), written);
  assert.deepEqual(w.scripts(), [script]);
});

test(
  "Save as… of a script in the trash: the new file takes its tab, the old one stays in the trash",
  options,
  async (t) => {
    const w = await hub(t);
    const gate = await w.share();
    const host = await w.host();
    const live = onShare(host);
    const rae = await w.guest(gate, "Rae");
    await live;
    await trash(rae);
    await inTrash(host).waitFor();
    await type(host, 0, " kept elsewhere");
    await inTrash(host).getByRole("button", { name: "Save as…" }).click();
    const ask = host.getByRole("dialog", { name: "Save main.jl as" });
    await ask.getByRole("textbox", { name: "File name" }).fill("kept.jl");
    await ask.getByRole("textbox", { name: "File name" }).press("Enter");
    const mine = start.replace("# one", "# one kept elsewhere");
    await until(
      () => w.scripts().includes("kept.jl") && w.file("kept.jl") === mine,
      () => w.scripts(),
    );
    await shows(host, mine);
    await until(
      async () => (await host.getByRole("tab", { name: /main\.jl/ }).count()) === 0,
      () => "main.jl still has a tab",
    );
    assert.equal(await inTrash(host).count(), 0);
    await delay(1500);
    assert.deepEqual(w.scripts(), ["kept.jl"]);
  },
);

test("a run goes on as the share ends: its output comes, and the page saves the script itself", options, async (t) => {
  const w = await hub(t);
  let finish = () => {};
  w.paperboatd.on.print = (code) => (code.includes("answer = 42") ? "started\n" : undefined);
  w.paperboatd.on.eval = (code) =>
    code.includes("answer = 42")
      ? new Promise((done) => {
          finish = () => done({ "text/plain": "42" });
        })
      : undefined;
  const gate = await w.share();
  const host = await w.host();
  const live = onShare(host);
  await w.guest(gate, "Rae");
  await live;
  await type(host, 1, "answer = 42");
  await host.keyboard.press("F5");
  await host
    .locator(".crun pre")
    .filter({ hasText: "started" })
    .waitFor()
    .catch(async () => assert.fail(`no output of the run: ${await host.locator("body").innerText()}`));
  const running = host.getByRole("tab", { name: /main\.jl/ }).getByLabel("Running");
  await running.waitFor();
  gate.child.kill();
  await gate.exited;
  const typed = start.replace("# one\n", "# one\nanswer = 42");
  await type(host, 2, " typed while it runs");
  const whole = typed.replace("# two", "# two typed while it runs");
  await until(
    () => w.file() === whole,
    () => w.file(),
  );
  finish();
  await running.waitFor({ state: "detached" });
  await shows(host, whole);
  assert.equal(w.file(), whole);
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
  await row(rae, script).focus();
  await rae.keyboard.press("Delete");
  await left;
  // the host's page, which typed nothing that isn't in the file, says so and leaves it in the trash
  await inTrash(host).waitFor();
  await delay(2000);
  assert.ok(!fs.existsSync(path.join(w.root, script)));
  const back = onShare(host);
  await rae.getByRole("button", { name: "Undo", exact: true }).click();
  await back;
  assert.equal(await inTrash(host).count(), 0);
  // so it comes back under its own name
  assert.deepEqual(w.scripts(), [script]);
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
