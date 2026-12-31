// Opt in with JULIX_SHARE_GATEWAY pointing to the built gateway in a sandbox with the three packed apps.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { findShare } from "@paperboatlab/collab/share";
import type { SocketMessage } from "@paperboatlab/collab/websocket";
import type { Page, WebSocket } from "playwright-core";
import { runtimeDir } from "../server/control.ts";
import { type Board, BOARDS } from "../shared/boards.ts";
import { mountShared } from "../server/gateway.ts";
import { launch, skip } from "./browser.ts";
import { cardOn, onDisk, drop, row, figureCard, workspace } from "./boardPage.ts";
import { twoEdits } from "./draftCopy.ts";
import { heldReply } from "./heldReply.ts";
import { replacements, savedBytes } from "./scriptSaveFixture.ts";
import { gateway, share } from "./shareGateway.ts";

const board = ".paperboat/julix/boards/plots.toml";
const script = "first.jl";
const start = "\ufeffkeep = 7\r\nspeed = 4";
const options = { skip: skip || !gateway, timeout: 240000 };

test("the private mount checks file boundaries and never exposes a desktop route", async (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "private-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, script), start);
  fs.mkdirSync(path.join(root, ".paperboat"));
  fs.writeFileSync(path.join(root, ".paperboat", "hub.toml"), "schema = 3");
  fs.mkdirSync(path.join(root, "nested", ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(root, "nested", ".paperboat", "hub.toml"), "schema = 3");
  fs.writeFileSync(path.join(root, "nested", script), start);
  const grant = { execute: false };
  const person = { actor: "current", name: "Rae", color: 1, session: crypto.randomUUID() };
  // a Paperboat that still grants a list of scripts would give the whole hub unawares: nothing starts
  await assert.rejects(
    mountShared(root, { ...grant, files: [script] } as { execute: boolean }, () => person),
    /^Error: Update Paperboat to share Julix\.$/,
  );
  // nor would one with no folder for what the guests' runs leave
  await assert.rejects(
    mountShared(root, { execute: true }, () => person),
    /^Error: Update Paperboat to share Julix\.$/,
  );
  const mount = await mountShared(root, grant, (req) => (req.headers["x-test"] === "ok" ? person : undefined));
  t.after(() => mount.close());
  const base = `http://127.0.0.1:${mount.port}`;
  const headers = { "x-test": "ok" };
  assert.equal((await fetch(`${base}/access`)).status, 401);
  // what the other apps' pages open in Julix: a script made now too
  assert.deepEqual(mount.scripts(), [script]);
  const access = await (await fetch(`${base}/access`, { headers })).json();
  assert.deepEqual([access.name, access.actor, access.live], [person.name, person.actor, [script]]);
  assert.equal((await fetch(`${base}/api/file`, { headers })).status, 403);
  assert.equal((await fetch(`${base}/index.html`, { headers })).status, 404);
  assert.equal((await fetch(`${base}/events?window=${crypto.randomUUID()}&actor=old`, { headers })).status, 403);
  assert.equal((await fetch(`${base}/run`, { method: "POST", headers })).status, 403);
});

/** An Articula that only signs people in and says which file its page is asked for: `paperboat share` mounts it like
 *  the real one, which no release brings yet. Its page and its live text are its own tests' (articula test/shared/). */
const ARTICULA = `import http from "node:http";
import { once } from "node:events";
export async function mountShared(root, grant, authenticate) {
  const server = http.createServer((req, res) => {
    if (!authenticate(req)) return void res.writeHead(401).end();
    res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>Articula</title>");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { port: server.address().port, close: () => server.close() };
}`;

/** `articula`: the sandbox has an Articula too, which shares the hub (ARTICULA). */
async function fixture(t: TestContext, execute: boolean, articula = false) {
  execFileSync("scripts/sandbox.sh", ["--check"]);
  if (articula) {
    const app = path.join(process.env.PAPERBOAT_HOME!, "apps/articula");
    assert.ok(!fs.existsSync(app), "the sandbox has an Articula of its own");
    t.after(() => fs.rmSync(app, { recursive: true, force: true }));
    fs.mkdirSync(path.join(app, "share"), { recursive: true });
    fs.writeFileSync(path.join(app, "share/gateway.mjs"), ARTICULA);
  }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hub-"));
  const hub = crypto.randomUUID();
  const here = (file: string) => path.join(root, file);
  const codes = await import(
    pathToFileURL(path.join(process.env.PAPERBOAT_HOME!, "apps/malachite/server/shareCode.ts")).href
  );
  fs.mkdirSync(here(".paperboat"));
  fs.writeFileSync(here(".paperboat/hub.toml"), `schema = 3\nname = "Test"\nid = "${hub}"\n`);
  fs.appendFileSync(
    path.join(process.env.PAPERBOAT_HOME!, "hubs.toml"),
    `\n[[hub]]\nid = "${hub}"\npath = ${JSON.stringify(root)}\nplace = "local"\n`,
  );
  fs.mkdirSync(path.dirname(here(board)), { recursive: true });
  fs.writeFileSync(here(script), start);
  fs.writeFileSync(here("second.jl"), "# second script");
  fs.mkdirSync(here(".hidden"));
  fs.writeFileSync(here(".hidden/secret.jl"), "hidden = 1");
  fs.writeFileSync(here(board), BOARDS.writeBoard({ name: "Plots", columns: 6, cards: [] }));
  const browser = await launch();
  let gate = await share(root, execute);
  t.after(async () => {
    await browser.close();
    if (gate.child.exitCode === null) gate.child.kill();
    await gate.exited;
    fs.rmSync(codes.codeFile(root), { force: true });
    fs.rmSync(root, { recursive: true, force: true });
  });
  for (let i = 0, again = 0; ; i++) {
    if (gate.child.exitCode !== null) {
      await delay(100); // what it said last may still be in the pipe
      if (!gate.taken() || ++again > 3) throw Error("Gateway failed to start");
      gate = await share(root, execute);
      i = 0;
    } else if (i > 180) throw Error("Gateway failed to start");
    if ((await fetch(`${gate.origin}/h/${hub}/julix/access`).catch(() => null))?.status === 401) break;
    await delay(100);
  }
  const { origin } = gate;
  const base = `${origin}/h/${hub}`;
  const url = `${base}/julix/`;
  async function signIn(name: string, open: string | null = script) {
    const page = await (await browser.newContext()).newPage();
    page.setDefaultTimeout(12000);
    const sockets: WebSocket[] = [];
    const desktop: string[] = [];
    const well = `${base}/malachite/api/tree`;
    const requests: string[] = [];
    page.on("request", (r) => {
      const path = new URL(r.url()).pathname;
      if (!page.url().startsWith(url) && !r.url().startsWith(url)) return;
      if (path.includes("/api/") || path === "/events") {
        // (Malachite does a shared hub's file work, the gateway says what the hub holds and what its people can find, the
        // Boards are Julix's for anybody, and who may run code asks Julix's run routes)
        const files =
          (execute && path.includes("/julix/api/")) ||
          /\/julix\/api\/(events$|boards(\/|$))/.test(path) ||
          /\/malachite\/api\/(note|log|trash(\/(restore|delete|empty))?|upload|folder|move|raw)$/.test(path) ||
          ["overview", "list"].some((name) => path === `${new URL(base).pathname}/api/launcher/${name}`);
        if (!files && (path !== new URL(well).pathname || r.method() !== "GET")) desktop.push(path);
      }
      if (r.method() === "POST") requests.push(path);
    });
    t.after(() => assert.deepEqual(desktop, []));
    // the live text's sockets, and the event streams, which only Julix's own run routes may open besides
    page.on("websocket", (s) => {
      const path = new URL(s.url()).pathname;
      if (!path.endsWith("/events")) sockets.push(s);
      else if (path.includes("/api/") && !path.endsWith("/julix/api/events")) desktop.push(path);
    });
    const target = open === null ? url : `${url}?open=${encodeURIComponent(open)}`;
    await page.goto(target);
    await page.locator("input[name=name]").fill(name);
    await page.locator("input[name=code]").fill(codes.readCode(root));
    await page.locator("input[name=code]").press("Enter");
    // no name in the address and nothing opened here before: nothing is open
    if (open === null) await page.locator(".filesp").getByText(script, { exact: true }).waitFor();
    else if (open !== script)
      await page
        .getByText("The requested file is unavailable or not shared. Choose an available file from Files.")
        .waitFor();
    else await page.locator(".cm-content").waitFor();
    assert.equal(page.url(), target);
    return { page, sockets, requests };
  }
  /** As the People list of the host's own window does, through the door the share has for it. */
  async function takeOut(name: string) {
    const { socket: socketPath } = (await findShare(runtimeDir(), root))!;
    const ask = (method: string, route: string) =>
      new Promise<{ status?: number; body: string }>((resolve, reject) => {
        const headers = { "content-type": "application/json", "content-length": 0 };
        const request = http.request({ socketPath, method, path: route, headers, agent: false }, (res) => {
          let body = "";
          res.setEncoding("utf8").on("data", (chunk) => (body += chunk));
          res.on("end", () => resolve({ status: res.statusCode, body }));
        });
        request.on("error", reject).end();
      });
    const { people } = JSON.parse((await ask("GET", "/auth/people")).body) as {
      people: { id: string; name: string }[];
    };
    const person = people.find((p) => p.name === name)!;
    assert.equal((await ask("DELETE", `/auth/people/${person.id}`)).status, 204);
  }
  return { here, base, url, origin, signIn, takeOut, rotate: () => codes.newCode(root) };
}
const saved = (p: Page) =>
  p
    .locator("header [role=status]")
    .filter({ hasText: /^saved$/ })
    .waitFor();
async function choose(p: Page, name: string) {
  const key = p.locator("header .board-key");
  const on = (await key.getAttribute("aria-pressed")) === "true";
  if (name === board) {
    if (!on) {
      await key.click();
      await p.locator(".board-layer-board").waitFor();
    }
    return;
  }
  if (on) {
    await key.click();
    await p.locator(".ed .cm-content").waitFor();
  }
  await p.locator(".filesp").getByText(name, { exact: true }).first().click();
}
const post = (page: Page, route: string, body: object) =>
  page.evaluate(
    async ({ route, body }) => {
      const headers = { "content-type": "application/json" };
      return (await fetch(route, { method: "POST", headers, body: JSON.stringify(body) })).status;
    },
    { route, body },
  );
/** A variable's row in the Workspace, showing that value. */
const shows = (p: Page, name: string, value: string) =>
  row(p, name).filter({ has: p.locator(".var-row-value").getByText(value, { exact: true }) });
const windowOf = (sockets: WebSocket[]) => new URL(sockets.at(-1)!.url()).searchParams.get("window");
// Sign out is in the hub's window, which the icon in the bar opens
const signOut = async (p: Page) => {
  await p.locator(".ws-menu-key").click();
  await p.getByRole("dialog", { name: "Hub" }).getByRole("button", { name: "Sign out", exact: true }).click();
};
test("an unavailable explicit open stays empty until a file is deliberately selected", options, async (t) => {
  const w = await fixture(t, false);
  const { page, requests } = await w.signIn("Rae", ".hidden/secret.jl");
  const unavailable = "The requested file is unavailable or not shared. Choose an available file from Files.";
  await page.getByText(unavailable).waitFor();
  assert.equal(await page.locator(".cm-content").count(), 0);
  assert.equal(await page.getByText("hidden = 1", { exact: true }).count(), 0);
  assert.ok(await page.locator(".filesp").getByText(script, { exact: true }).count());
  for (const key of ["F5", "ControlOrMeta+Enter", "ControlOrMeta+Shift+Enter"]) await page.keyboard.press(key);
  await page.keyboard.press("Control+.");
  const run = page.locator(".notch[data-open] .run-notch").getByRole("button", { name: /^Run\b(?! cell)/ });
  await run.waitFor();
  assert.ok(await run.isDisabled());
  await page.keyboard.press("Escape");
  assert.ok(!requests.some((r) => /\/(run|segment|variable|cancel)$/.test(r)));

  await page.goto(`${w.url}?open=missing.jl`);
  await page.getByText(unavailable).waitFor();
  assert.equal(await page.locator(".cm-content").count(), 0);
  await page.locator(".filesp").getByText(script, { exact: true }).first().click();
  await page.locator(".cm-content").waitFor();
  assert.equal(page.url(), `${w.url}?open=${script}`);
  assert.deepEqual(await page.locator(".cm-line").allTextContents(), start.replace(/^\uFEFF/, "").split("\r\n"));
  assert.equal(fs.readFileSync(w.here(script), "utf8"), start);

  await page.reload();
  await page.locator(".cm-content").waitFor();
  assert.equal(page.url(), `${w.url}?open=${script}`);
  const returned = await page.context().newPage();
  await returned.goto(w.url);
  await returned.locator(".cm-content").waitFor();
  assert.deepEqual(await returned.locator(".cm-line").allTextContents(), start.replace(/^\uFEFF/, "").split("\r\n"));
  assert.equal(returned.url(), w.url);
  assert.ok(!requests.some((r) => /\/(run|segment|variable|cancel)$/.test(r)));
  await returned.close();
});

test("the gateway grants editing separately, with one sign-in for all three apps", options, async (t) => {
  const w = await fixture(t, false);
  const { page, sockets, requests } = await w.signIn("Rae");
  const runtimes = page.locator("header.bar .runtimes-key");
  assert.equal(await runtimes.count(), 1);
  await runtimes.getByRole("button", { name: "Runtimes" }).click();
  await page
    .getByRole("dialog", { name: "Runtimes" })
    .getByText("The host hasn't let you run code in this hub. Ask the host to allow it.")
    .waitFor();
  await page.keyboard.press("Escape");
  for (const mount of ["malachite", "simplicial"])
    assert.equal((await page.request.get(`${w.base}/${mount}/`)).status(), 200);
  assert.equal((await page.request.get(`${w.url}api/file?path=${script}`)).status(), 403);
  assert.equal((await page.request.get(`${w.url}index.html`)).status(), 404);
  assert.equal(
    (await page.request.post(`${w.url}run`, { headers: { origin: "https://other.invalid" } })).status(),
    403,
  );
  await page.locator(".cm-content").focus();
  await page.keyboard.insertText("#");
  await saved(page);
  assert.equal(fs.readFileSync(w.here(script), "utf8"), start.replace("keep", "#keep"));
  assert.equal(await page.locator(".ed").getByRole("button", { name: /Run/ }).count(), 0);
  // the REPL's line is off, no Workspace, and the sentence once on the page
  assert.ok(await page.getByLabel("Julia expression").isDisabled());
  assert.equal(await page.getByRole("tab", { name: /Variables/ }).count(), 0);
  assert.equal(
    await page
      .getByText("The host hasn't let you run code in this hub. Ask the host to allow it.")
      .filter({ visible: true })
      .count(),
    1,
  );
  assert.equal(
    await page
      .locator(".filesp")
      .getByText(/toml|secret.jl/)
      .count(),
    0,
  );
  for (const key of ["F5", "ControlOrMeta+Shift+Enter", "ControlOrMeta+Enter", "ControlOrMeta+F5"])
    await page.keyboard.press(key);
  assert.equal(await page.locator(".crun").count(), 0);
  await page.keyboard.press("Control+.");
  const controls = page.locator(".notch[data-open] .run-notch");
  const run = controls.getByRole("button", { name: /^Run\b(?! cell)/ });
  await run.waitFor();
  assert.ok(await run.isDisabled());
  assert.ok(await controls.getByRole("button", { name: "Run cell", exact: true }).isDisabled());
  assert.equal(await controls.getByRole("button", { name: /Interrupt|Restart/ }).count(), 0);
  await page.keyboard.press("Escape");
  for (const theme of ["Dark", "Light"]) {
    await page.getByRole("menubar").getByText("View", { exact: true }).click();
    await page.locator(".menu-item").getByText(theme, { exact: true }).click();
    await page.waitForFunction((t) => document.documentElement.dataset.theme === t, theme.toLowerCase());
  }
  await page.getByRole("menubar").getByText("Kernel", { exact: true }).click();
  assert.ok(await page.getByRole("menuitem", { name: /^Run first.jl/ }).isDisabled());
  await page.keyboard.press("Escape");
  const window = windowOf(sockets);
  assert.ok(!requests.some((r) => r.includes("/julix/api/")));
  assert.equal(await post(page, "join", { window, path: ".hidden/secret.jl" }), 404);
  // sent beside the page, which asks no such route itself
  for (const route of ["run", "debug", "interrupt", "restart", "session", "session/start"]) {
    const sent = { headers: { origin: w.origin }, data: { kind: "console", code: "1" } };
    assert.equal((await page.request.post(`${w.url}api/${route}`, sent)).status(), 403, route);
  }
  for (const route of ["events", "runs", "variables", "values?name=keep", "figures"])
    assert.equal((await page.request.get(`${w.url}api/${route}`)).status(), 403, route);
  assert.equal((await page.request.get(`${w.url}events?window=${window}&actor=wrong`)).status(), 403);
});

test("with the permission the REPL runs any line, says who ran it, and completes names", options, async (t) => {
  const w = await fixture(t, true);
  const { page } = await w.signIn("Rae");
  await saved(page);
  const line = page.getByLabel("Julia expression");
  await line.fill("qa_scalar = sum(1:17)");
  await line.press("Enter");
  await row(page, "qa_scalar").waitFor({ timeout: 120000 });
  await page.locator(".crun").filter({ hasText: "julia> qa_scalar = sum(1:17) · Rae" }).waitFor();
  await line.fill("qa_sc");
  await line.press("Tab");
  await page.waitForFunction(
    () => document.querySelector<HTMLInputElement>('input[aria-label="Julia expression"]')?.value === "qa_scalar",
  );
  // the line is kept for this hub
  await page.reload();
  await page.getByLabel("Julia expression").press("ArrowUp");
  assert.equal(await page.getByLabel("Julia expression").inputValue(), "qa_scalar = sum(1:17)");
  await row(page, "qa_scalar").waitFor();
});

for (const success of [false, true])
  test(`gateway rejoin with delayed Save ${success ? "success" : "failure"}`, options, async (t) => {
    const w = await fixture(t, false);
    const profiles = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
    const cookies = await Promise.all(
      profiles.map(async ({ page }) => {
        const auth = await page.context().cookies(w.url);
        await page.close();
        return auth.map((c) => `${c.name}=${c.value}`).join("; ");
      }),
    );
    await heldReply(w.url, cookies, w.here("."), script, success);
    const reopened = await profiles[0].page.context().newPage();
    await reopened.goto(w.url);
    await reopened
      .locator(".cm-line")
      .filter({ hasText: success ? "nextkeep == 7" : "keep == 7" })
      .waitFor();
    await saved(reopened);
  });

function editScript(file: string) {
  const edit = async (p: Page, code: string) => {
    await p.locator(".cm-content").focus();
    await p.keyboard.press("ControlOrMeta+a");
    await p.keyboard.insertText(code);
    await p.waitForFunction(
      (text) => Array.from(document.querySelectorAll(".cm-line"), (el) => el.textContent).join("\n") === text,
      code,
    );
    await saved(p);
    assert.equal(
      fs
        .readFileSync(file, "utf8")
        .replace(/^\uFEFF/, "")
        .replace(/\r\n/g, "\n"),
      code,
    );
  };

  return edit;
}

test("a run waits for the one before it, and both see each run with who started it", options, async (t) => {
  const w = await fixture(t, true);
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
  const edit = editScript(w.here(script));
  const order = w.here("order.txt");
  await edit(
    a,
    `open("order.txt","a") do io
 print(io,"A")
end
for i in 1:600
 isfile("release") && break
 sleep(0.1)
end
println("first complete")`,
  );
  await a.keyboard.press("F5");
  for (let i = 0; !fs.existsSync(order); i++) {
    assert.ok(i < 1200, await a.locator(".clines").innerText());
    await delay(100);
  }
  await b.locator(".cm-line").filter({ hasText: "first complete" }).waitFor();
  await edit(
    b,
    `@assert read("order.txt",String) == "A"
open("order.txt","a") do io
 print(io,"B")
end
println("second complete")`,
  );
  await b.keyboard.press("F5");
  await a.reload();
  await a.locator(".cm-content").waitFor();
  for (const p of [a, b]) {
    await p.locator(".crun").nth(1).getByText("queued", { exact: true }).waitFor();
    assert.deepEqual(await p.locator(".crun > .d:first-child").allTextContents(), [
      "run first.jl · Rae",
      "run first.jl · Sam",
    ]);
  }
  fs.writeFileSync(w.here("release"), "");
  for (const p of [a, b]) {
    await p.locator(".crun pre").getByText("second complete").waitFor();
    assert.deepEqual(
      (await p.locator(".crun pre").allTextContents()).map((x) => x.trim()),
      ["first complete", "second complete"],
    );
    assert.equal(await p.locator(".crun").count(), 2);
  }
  assert.equal(fs.readFileSync(order, "utf8"), "AB");
});

test(
  "stopping another's run and restarting are asked first, and access ends with sign-out and rotation",
  options,
  async (t) => {
    const w = await fixture(t, true);
    const [{ page: a, sockets: sa }, { page: b, sockets: sb }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
    await Promise.all([saved(a), saved(b)]);
    for (const [from, to, name] of [
      [a, b, "Rae"],
      [b, a, "Sam"],
    ] as const) {
      await from.locator(".cm-line").first().click();
      await from.keyboard.press("Shift+ArrowLeft");
      await to.locator(".pb-text-peer-selection").first().waitFor();
      assert.equal(await to.locator(".pb-text-peer-caret").getAttribute("data-name"), name);
      assert.equal(await to.locator(".peer-pointer").getAttribute("data-name"), name);
    }
    assert.equal(await post(a, "join", { window: windowOf(sb), path: script }), 403);
    const edit = editScript(w.here(script));
    const run = (p: Page) => p.keyboard.press("F5");
    const there = async (file: string) => {
      for (let i = 0; !fs.existsSync(w.here(file)); i++) {
        // (the REPL is read only on failure: a page whose access ended has none)
        if (i >= 1200) assert.fail(`${file}: ${await a.locator(".clines").innerText()}`);
        await delay(100);
      }
    };
    const kernel = async (p: Page, item: string) => {
      await p.getByRole("menubar").getByRole("menuitem", { name: "Kernel", exact: true }).click();
      await p.getByRole("menuitem", { name: item }).click();
    };
    await edit(
      a,
      `keep = 7
counter = [7]
struct Pic end
Base.show(io::IO, ::MIME"image/svg+xml", ::Pic) = print(io, "<svg xmlns='http://www.w3.org/2000/svg' width='40' height='20'/>")
Pic()`,
    );
    await run(a);
    await shows(b, "keep", "7").waitFor({ timeout: 180000 });
    await a.locator(".figp:not(.away) img").first().waitFor();
    await choose(b, board);
    await drop(a, row(a, "keep"));
    await b.locator(".board-scalar output").filter({ hasText: /^7$/ }).first().waitFor();
    await workspace(a)
      .getByRole("tab", { name: /Figures/ })
      .click();
    await drop(a, figureCard(a, 1));
    await choose(a, board);
    for (const p of [a, b])
      await p.waitForFunction(() => document.querySelector<HTMLImageElement>(".board-figure img")?.naturalWidth === 40);
    await saved(a);
    assert.deepEqual(
      BOARDS.parseBoard(fs.readFileSync(w.here(board), "utf8"))
        .cards.map((c) => c.kind)
        .sort(),
      ["figure", "variable"],
    );
    for (const p of [a, b]) await choose(p, script);
    await workspace(a)
      .getByRole("tab", { name: /Variables/ })
      .click();

    // Sam stops Rae's run: asked first, and Cancel leaves it running
    await edit(
      a,
      `write("interrupting.txt","started")
t = time()
while time() - t < 45
  global sample = rand()
end
write("unexpected.txt","ran")`,
    );
    await run(a);
    await there("interrupting.txt");
    const stop = b.getByRole("dialog").getByText("Rae is running first.jl. Stop it?");
    await kernel(b, "Interrupt");
    await stop.waitFor();
    await b
      .getByRole("dialog")
      .getByRole("button", { name: /^Cancel/ })
      .click();
    await stop.waitFor({ state: "detached" });
    assert.equal(await a.locator(".crun .run").count(), 1);
    await kernel(b, "Interrupt");
    await b.getByRole("dialog").getByRole("button", { name: /^Stop/ }).click();
    await a.locator(".crun .run").waitFor({ state: "detached", timeout: 60000 });
    assert.ok(!fs.existsSync(w.here("unexpected.txt")));
    // one's own run stops at once, and what was there stays
    await edit(b, 'write("own.txt","1")\nsleep(45)\nwrite("unexpected.txt","ran")');
    await run(b);
    await there("own.txt");
    await kernel(b, "Interrupt");
    await b.locator(".crun .run").waitFor({ state: "detached", timeout: 60000 });
    assert.equal(await b.getByRole("dialog").count(), 0);
    await edit(a, '@assert keep == 7 && counter == [7]\nprintln("state retained")');
    await run(a);
    await b.locator(".crun pre").getByText("state retained").first().waitFor();

    // a restart takes everybody's variables: asked first while others are here
    await kernel(b, "Restart the Julia session");
    await b.getByRole("dialog").getByText("Everybody's variables are cleared.").waitFor();
    await b
      .getByRole("dialog")
      .getByRole("button", { name: /^Cancel/ })
      .click();
    assert.equal(await shows(a, "keep", "7").count(), 1);
    await kernel(b, "Restart the Julia session");
    await b
      .getByRole("dialog")
      .getByRole("button", { name: /^Restart/ })
      .click();
    for (const p of [a, b]) await shows(p, "keep", "7").waitFor({ state: "detached", timeout: 60000 });

    // a run that waits doesn't start once its person has signed out
    await edit(a, 'write("running.txt","1")\nsleep(8)\nwrite("finished.txt","1")');
    await run(a);
    await there("running.txt");
    // a window reloaded leaves its script going
    await a.reload();
    await a.locator(".crun .run").waitFor();
    await edit(b, 'write("revoked.txt","1")');
    await run(b);
    await a.getByText("queued", { exact: true }).waitFor();
    const otherTab = await b.context().newPage();
    await otherTab.goto(w.url);
    const closed = sb.at(-1)!.waitForEvent("close", { timeout: 12000 });
    await signOut(otherTab);
    await otherTab.locator("input[name=name]").waitFor();
    await closed;
    await b.getByRole("dialog", { name: "Access ended" }).waitFor();
    assert.equal((await b.request.get(`${w.url}access`)).status(), 401);
    assert.equal((await b.request.get(`${w.url}api/runs`)).status(), 401);
    assert.ok(sb.at(-1)?.isClosed());
    await there("finished.txt");
    await a.locator(".crun .er").filter({ hasText: "permission withdrawn" }).waitFor();
    assert.ok(!fs.existsSync(w.here("revoked.txt")));

    // signing out stops one's own script, as Stop does, and the next one's turn comes
    const c = await w.signIn("Cleo");
    await edit(c.page, 'write("own-going.txt","1")\nsleep(60)\nwrite("own-done.txt","1")');
    await run(c.page);
    await there("own-going.txt");
    await edit(a, 'write("next.txt","1")');
    await run(a);
    await signOut(c.page);
    await there("next.txt");
    assert.ok(!fs.existsSync(w.here("own-done.txt")));

    // so does being taken out by the host
    const d = await w.signIn("Dana");
    await edit(d.page, 'write("taken-going.txt","1")\nsleep(60)\nwrite("taken-done.txt","1")');
    await run(d.page);
    await there("taken-going.txt");
    await edit(a, 'write("after-taken.txt","1")');
    await run(a);
    await w.takeOut("Dana");
    await there("after-taken.txt");
    assert.ok(!fs.existsSync(w.here("taken-done.txt")));

    // a new code ends their sign-in: their script stops, and the one that waits doesn't start
    await edit(a, 'write("rotating.txt","1")\nsleep(60)\nwrite("completed.txt","1")');
    await run(a);
    await there("rotating.txt");
    await edit(a, 'write("after-rotation.txt","1")');
    await run(a);
    await a.getByText("queued", { exact: true }).waitFor();
    w.rotate();
    await a.getByRole("dialog", { name: "Access ended" }).waitFor();
    assert.ok(sa.at(-1)?.isClosed());
    assert.equal((await a.request.get(`${w.url}access`)).status(), 401);
    assert.equal(await post(a, "api/run", { kind: "console", code: "1" }), 401);
    assert.ok(!fs.existsSync(w.here("Project.toml")));
    assert.ok(!fs.existsSync(w.here("Manifest.toml")));
    const { page } = await w.signIn("Pat");
    await page.locator(".cm-line").filter({ hasText: "after-rotation.txt" }).waitFor();
    await page.locator(".crun").filter({ hasText: "permission withdrawn" }).nth(1).waitFor();
    await page.locator(".crun").filter({ hasText: "InterruptException" }).nth(1).waitFor();
    assert.ok(!fs.existsSync(w.here("completed.txt")));
    assert.ok(!fs.existsSync(w.here("after-rotation.txt")));
    assert.ok(!fs.existsSync(w.here("revoked.txt")));
  },
);

for (const held of [false, true])
  test(
    `two ${held ? "held" : "offline"} edits in a script stay downloadable through code rotation`,
    options,
    async (t) => {
      const w = await fixture(t, false);
      const { page: a } = await w.signIn("Rae");
      await a.locator(".cm-content").focus();
      if (held) fs.chmodSync(w.here(script), 0o444);
      else {
        await a.context().setOffline(true);
        await a.getByText("Disconnected").waitFor();
      }
      const scriptCopy = await twoEdits(a, start, held);
      w.rotate();
      if (!held) await a.context().setOffline(false);
      // the window has the copy's key and the key back in; closed, the script stays behind it, only read
      const ended = a.getByRole("dialog", { name: "Access ended" });
      await ended.getByRole("button", { name: "Sign in, in a new tab" }).waitFor();
      await ended.getByRole("button", { name: "Download copy" }).waitFor();
      await ended.getByRole("button", { name: "Close", exact: true }).click();
      const text = a.locator(".cm-content");
      const before = await text.innerText();
      await text.focus();
      await a.keyboard.insertText("third");
      assert.equal(await text.innerText(), before);
      await scriptCopy();
      const fresh = await w.signIn("Pat");
      if (held) await fresh.page.getByText(/Write failed/).waitFor();
      else await saved(fresh.page);
      assert.equal(fs.readFileSync(w.here(script), "utf8"), start);
    },
  );

test(
  "a shared hub's icon opens its window with what it holds and Sign out; the name shows the files",
  options,
  async (t) => {
    const w = await fixture(t, false);
    const { page } = await w.signIn("Rae");
    const tree = page.getByRole("tree", { name: "Files" });
    await page.keyboard.press("ControlOrMeta+b");
    await tree.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Files", exact: true }).click();
    await tree.waitFor();
    await page.getByRole("button", { name: "Hub: Test · sign out", exact: true }).click();
    const hubWindow = page.getByRole("dialog", { name: "Hub" });
    assert.equal(await hubWindow.locator(".detail-name").textContent(), "Test");
    // what the hub holds, from the gateway; no other hub, no Close hub: a browser's page can do neither
    await hubWindow.locator(".hub-stats").getByText("files").waitFor();
    assert.deepEqual(await hubWindow.locator(".detail-end button").allInnerTexts(), ["Open hub page", "Sign out"]);
    assert.equal(await hubWindow.getByRole("button", { name: /Close hub|Reveal|file explorer/ }).count(), 0);
    await page.keyboard.press("Escape");
    await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
    await page.getByRole("menu").getByRole("menuitem", { name: "Sign out of shared hub" }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Hub: Test · sign out", exact: true }).click();
    await hubWindow.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.locator("input[name=name]").waitFor();
    assert.equal((await page.request.get(`${w.url}access`)).status(), 401);
  },
);

test("a guest reads About, with nothing of the host's computer in it", options, async (t) => {
  const w = await fixture(t, false);
  const { page } = await w.signIn("Rae");
  await page.getByRole("menubar").getByRole("menuitem", { name: "Help", exact: true }).click();
  await page.getByRole("menu").getByRole("menuitem", { name: "About Julix" }).click();
  const about = page.getByRole("dialog", { name: "About" });
  const { version } = JSON.parse(fs.readFileSync("package.json", "utf8"));
  assert.equal(await about.locator(".about-version b").innerText(), `Version ${version}`);
  // no Check for updates, and not the Paperboat that serves the page
  assert.deepEqual(await about.locator(".about-keys button").allInnerTexts(), [
    "Copy version info",
    "Source on GitHub",
  ]);
  assert.equal(await about.getByText(/Paperboat \d|Paperboat not installed/).count(), 0);
});

test("signing out with an unwritten revision keeps a local download", options, async (t) => {
  const w = await fixture(t, false);
  const { page } = await w.signIn("Rae");
  fs.chmodSync(w.here(script), 0o444);
  await page.locator(".cm-content").focus();
  await page.keyboard.insertText("unwritten");
  await page.getByText(/Write failed/).waitFor();
  await signOut(page);
  const ended = page.getByRole("dialog", { name: "Access ended" });
  await ended.waitFor();
  assert.equal((await page.request.get(`${w.url}access`)).status(), 401);
  const getting = page.waitForEvent("download");
  await ended.getByRole("button", { name: "Download copy" }).click();
  const copy = await getting;
  assert.equal(fs.readFileSync(await copy.path(), "utf8"), start.replace("keep", "unwrittenkeep"));
  assert.equal(fs.readFileSync(w.here(script), "utf8"), start);
  await copy.delete();
});

test("installed text pointers follow the local line and keep their names in both directions", options, async (t) => {
  const w = await fixture(t, false);
  const long = `# ${"abcd ".repeat(42)}`;
  const text = Array.from({ length: 80 }, (_, n) => (n === 12 ? long : `# row ${n}`)).join("\n");
  fs.writeFileSync(w.here(script), text);
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
  await a.setViewportSize({ width: 920, height: 810 });
  await b.setViewportSize({ width: 1690, height: 840 });
  await a.keyboard.press("ControlOrMeta+,");
  await a.getByText("Editor", { exact: true }).last().click();
  await a.getByRole("switch", { name: "Wrap lines" }).click();
  await a.keyboard.press("Escape");
  await b.emulateMedia({ reducedMotion: "reduce" });
  for (const p of [a, b]) {
    await p.evaluate(() => document.fonts.ready.then(() => {}));
    await p.locator(".cm-scroller").evaluate(
      (el, n) => {
        el.scrollTop = n;
      },
      p === a ? 130 : 60,
    );
  }
  async function point(from: Page, to: Page, name: string, offset: number) {
    const edge = (p: Page) =>
      p
        .locator(".cm-line")
        .filter({ hasText: "abcd" })
        .evaluate((el, n) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node && n > (node.textContent?.length ?? 0)) {
            n -= node.textContent?.length ?? 0;
            node = walker.nextNode();
          }
          if (!node) throw new Error("Missing code");
          const r = document.createRange();
          r.setStart(node, n);
          r.collapse(true);
          const box = r.getBoundingClientRect();
          return { x: box.x, y: box.y + box.height / 2, bottom: box.bottom };
        }, offset);
    const start = await edge(from);
    await from.mouse.move(start.x + 1, start.y);
    const expected = await edge(to);
    await to.waitForFunction(
      ({ name, x, bottom }) => {
        const dot = document.querySelector<HTMLElement>(".pb-text-pointer");
        const label = document.querySelector<HTMLElement>(".pb-pointer-name");
        const box = dot?.getBoundingClientRect();
        return (
          !!box &&
          Math.abs(box.x + box.width / 2 - x) < 3 &&
          Math.abs(box.top - bottom) < 2 &&
          dot?.dataset.name === name &&
          label?.textContent === name &&
          label.offsetWidth > 0 &&
          getComputedStyle(label).opacity !== "0"
        );
      },
      { ...expected, name },
    );
    const label = to.locator(".pb-pointer-name");
    assert.equal(await label.evaluate((el) => getComputedStyle(el).pointerEvents), "none");
    const box = await label.boundingBox();
    assert.ok(box);
    if (to === b)
      assert.equal(await to.locator(".pb-pointer-trail").evaluate((el) => el.getBoundingClientRect().width), 0);
    return box;
  }
  for (const [from, to, name] of [
    [a, b, "Rae"],
    [b, a, "Sam"],
  ] as const) {
    const first = await point(from, to, name, 12);
    const next = await point(from, to, name, 108);
    assert.ok(first.x !== next.x || first.y !== next.y);
    await from.mouse.down();
    await from.mouse.up();
    await from.keyboard.press("Shift+ArrowLeft");
    await to.locator(".pb-text-peer-selection").first().waitFor();
    assert.equal(await to.locator(".pb-text-peer-caret").getAttribute("data-name"), name);
  }
  await b.keyboard.press("ArrowRight");
  await b.keyboard.insertText("local");
  await saved(b);
  await a.locator(".cm-line").filter({ hasText: "local" }).waitFor();
  await b.keyboard.press("ControlOrMeta+z");
  await saved(b);
  await a.locator(".cm-line").filter({ hasText: "local" }).waitFor({ state: "detached" });
  assert.equal(fs.readFileSync(w.here(script), "utf8"), text);
  await choose(b, board);
  await b.locator(".board-layer-board").waitFor();
  await a.locator(".pb-pointer-name,.pb-text-pointer,.pb-text-peer-caret").first().waitFor({ state: "detached" });
  await choose(b, script);
  await b.locator(".cm-content").focus();
  await point(b, a, "Sam", 15);
  await b.context().setOffline(true);
  await a.locator(".pb-pointer-name").waitFor({ state: "detached" });
  await b.context().setOffline(false);
  await saved(b);
  await point(b, a, "Sam", 25);
  await signOut(b);
  await a.locator(".pb-pointer-name,.pb-text-pointer,.pb-text-peer-caret").first().waitFor({ state: "detached" });
});

test("two moving names stay attached through crossing, clipping and zoom reset", options, async (t) => {
  const w = await fixture(t, false);
  const text = Array.from({ length: 100 }, (_, i) =>
    i === 32
      ? "energy = sum(abs2, velocity) / 2  # kinetic energy per unit mass"
      : `velocity[${i + 1}] = initial_speed * cos(frequency * times[${i + 1}]) * exp(-damping * times[${i + 1}])`,
  ).join("\n");
  fs.writeFileSync(w.here(script), text);
  const [{ page: a }, { page: b }, { page: reader }] = await Promise.all(
    ["Rae", "Sam", "Pat"].map((name) => w.signIn(name)),
  );
  const line = (p: Page) => p.locator(".cm-line").filter({ hasText: "energy =" });
  for (const p of [a, b, reader]) {
    await p.evaluate(() => document.fonts.ready.then(() => {}));
    await p.locator(".cm-scroller").evaluate((el) => {
      el.scrollTop = 470;
    });
    await line(p).waitFor();
  }
  async function move(page: Page, fraction: number) {
    const point = await line(page).evaluate((el, f) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const box = r.getBoundingClientRect();
      return { x: box.left + f * box.width, y: box.top + box.height / 2 };
    }, fraction);
    await page.mouse.move(point.x, point.y);
  }
  const scroller = reader.locator(".cm-scroller");
  for (const zoom of [1, 1.15, 1]) {
    await reader.evaluate((factor) => {
      document.documentElement.style.zoom = String(factor);
    }, zoom);
    const right = await line(reader).evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect().right;
    });
    await reader.setViewportSize({ width: Math.ceil(right + 42 * zoom), height: 625 });
    await line(reader).evaluate((el) => el.scrollIntoView({ block: "center", inline: "start" }));
    await scroller.evaluate((el) => {
      el.scrollLeft = 0;
    });
    for (const fraction of [0.41, 0.5, 0.59]) {
      await Promise.all([move(a, fraction), move(b, 1 - fraction)]);
      await reader.waitForFunction((target) => {
        const x = (name: string) =>
          document.querySelector(`.pb-text-pointer[data-name="${name}"]`)?.getBoundingClientRect().x;
        const rae = x("Rae"),
          sam = x("Sam");
        if (rae === undefined || sam === undefined) return false;
        return target === 0.5 ? Math.abs(rae - sam) < 1 : (target < 0.5 ? sam - rae : rae - sam) > 70;
      }, fraction);
      await checkNames();
    }
    const position = await scroller.evaluate((el) => el.scrollTop);
    // Keep the text midpoint visible but clip the whole dot below the viewport.
    await line(reader).evaluate((el, factor) => {
      const view = el.closest(".cm-scroller")!;
      const range = document.createRange();
      range.selectNodeContents(el);
      view.scrollTop += (range.getBoundingClientRect().bottom - view.getBoundingClientRect().bottom - 3) / factor;
    }, zoom);
    await reader.locator(".pb-text-pointer,.pb-pointer-name").first().waitFor({ state: "detached" });
    await scroller.evaluate((el) => {
      el.scrollTop = 0;
    });
    await reader.waitForFunction(() => {
      const line = [...document.querySelectorAll(".cm-line")].find((el) => el.textContent?.startsWith("energy ="));
      return !line || line.getBoundingClientRect().top > innerHeight;
    });
    assert.equal(await reader.locator(".pb-text-pointer,.pb-pointer-name").count(), 0);
    await scroller.evaluate((el, y) => {
      el.scrollTop = y;
    }, position);
    await checkNames();
  }

  // Drag across a badge and repeat with the peers out of the editor.
  const badge = reader.locator('.pb-text-pointer[data-name="Rae"] .pb-pointer-name');
  await reader.waitForFunction(() =>
    [...document.querySelectorAll(".pb-pointer-trail")].every((el) => el.getBoundingClientRect().width === 0),
  );
  const rect = await badge.boundingBox();
  assert.ok(rect);
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  async function select() {
    await reader.mouse.click(x, y);
    await reader.locator(".cm-content:focus").waitFor();
    await reader.mouse.move(x - 15, y);
    await reader.mouse.down();
    await reader.mouse.move(x + 25, y, { steps: 6 });
    await reader.mouse.up();
    return reader.evaluate(() => {
      const selection = document.getSelection()!;
      return [selection.anchorOffset, selection.focusOffset, selection.toString()];
    });
  }
  const through = await select();
  assert.ok(through[2]);
  await Promise.all([a.mouse.move(2, 2), b.mouse.move(2, 2)]);
  await badge.waitFor({ state: "detached" });
  assert.deepEqual(await select(), through);
  assert.equal(fs.readFileSync(w.here(script), "utf8"), text);

  async function checkNames() {
    await reader.waitForFunction(() => {
      const badges = [...document.querySelectorAll<HTMLElement>(".pb-pointer-name")];
      return badges.length === 2 && badges.every((el) => !el.hidden && Number(getComputedStyle(el).opacity) > 0.95);
    });
    const placements = await reader.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(
        [...document.querySelectorAll(".cm-line")].find((el) => el.textContent?.startsWith("energy ="))!,
      );
      const bottom = range.getBoundingClientRect().bottom;
      return [...document.querySelectorAll<HTMLElement>(".pb-pointer-name")].map((badge) => {
        const name = badge.textContent;
        const dot = badge.closest<HTMLElement>(".pb-text-pointer")!;
        const trail = dot.querySelector(".pb-pointer-trail")!.getBoundingClientRect();
        const box = badge.getBoundingClientRect(),
          point = dot.getBoundingClientRect();
        const distance = Math.hypot(
          Math.max(0, box.left - point.right, point.left - box.right),
          Math.max(0, box.top - point.bottom, point.top - box.bottom),
        );
        const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return {
          name,
          owner: dot.dataset.name,
          distance,
          editable: !!target?.closest(".cm-content"),
          below: Math.min(point.top, trail.top) >= bottom - 1,
        };
      });
    });
    assert.deepEqual(placements.map((p) => p.name).sort(), ["Rae", "Sam"]);
    for (const p of placements) {
      assert.equal(p.owner, p.name);
      assert.ok(p.distance < 4, JSON.stringify(p));
      assert.ok(p.below, JSON.stringify(p));
      assert.ok(p.editable);
    }
  }
});

test("a Board file that can't be read is said and left as it is, until it can", options, async (t) => {
  const w = await fixture(t, false);
  const invalid = 'title = "Overview"\n';
  fs.writeFileSync(w.here(board), invalid);
  const { page } = await w.signIn("Rae");
  await choose(page, board);
  const bad = page.getByRole("list", { name: "Files that aren't Boards" });
  await bad.getByText(/plots\.toml isn't a Board file/).waitFor();
  assert.equal(fs.readFileSync(w.here(board), "utf8"), invalid);
  fs.writeFileSync(w.here(board), BOARDS.writeBoard({ name: "Overview", columns: 6, cards: [] }));
  await bad.waitFor({ state: "detached" });
  await page.getByText("Nothing on this Board yet.").waitFor();
});

test("installed Julia plots and series reach both Boards", {
  ...options,
  skip: options.skip || !process.env.JULIX_SHARE_PACKAGES,
}, async (t) => {
  const w = await fixture(t, true);
  fs.cpSync(process.env.JULIX_SHARE_PACKAGES!, w.here("deps"), { recursive: true, verbatimSymlinks: true });
  fs.writeFileSync(
    w.here(script),
    `pushfirst!(DEPOT_PATH,joinpath(pwd(),"deps"))
pushfirst!(LOAD_PATH,joinpath(pwd(),"deps","env"))
using JulixPlot, JulixBase
speed = 4
signal = Series([0.,1.,2.],[2.,4.,8.]; name="position",unit="m")
fig = Figure()
ax = Axis(fig[1,1];title="Motion")
lines!(ax,signal.t,signal.value)
display(fig)
save("motion.png", fig)
save_results("motion.pbr", [signal])
println("plot ready")`,
  );
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
  await a.keyboard.press("F5");
  await a.locator(".crun pre").getByText("plot ready").waitFor({ timeout: 180000 });
  // the run's picture and results file are in the other person's Files
  for (const file of ["motion.png", "motion.pbr"])
    await b.locator(".filesp").getByText(file, { exact: true }).waitFor();
  for (const p of [a, b]) await p.locator(".figp:not(.away) .fig-axis-cell canvas").first().waitFor();
  await b.getByRole("button", { name: /^Hide Figure/ }).click();
  await b.locator(".figp.away").waitFor();
  await choose(b, board);
  await drop(a, row(a, "speed"));
  await drop(a, row(a, "signal"), 2);
  await workspace(a)
    .getByRole("tab", { name: /Figures/ })
    .click();
  await drop(a, figureCard(a, 1), 0, 2);
  await choose(a, board);
  for (const p of [a, b]) {
    await p.locator(".board-figure .fig-axis-cell canvas").first().waitFor();
    await p.getByText("Motion", { exact: true }).filter({ visible: true }).first().waitFor();
    await p.locator(".board-scalar output").filter({ hasText: /^4$/ }).waitFor();
    await p.locator(".board-series canvas").first().waitFor();
    assert.equal(await p.getByLabel("Variable name", { exact: true }).count(), 0);
    assert.equal(await p.getByLabel("Figure number").count(), 0);
    assert.equal(await p.locator(".board-view .live-tools").count(), 0);
  }
  await choose(b, script);
  await row(b, "signal").click();
  await workspace(b).getByRole("tab", { name: "Samples" }).click();
  const field = async (p: Page, label: string, value: string, status = 200) => {
    const input = workspace(p).getByLabel(label, { exact: true });
    const result = p.waitForResponse((r) => r.url().endsWith("/api/series"));
    await input.fill(value);
    await input.press("Enter");
    assert.equal((await result).status(), status);
    if (status === 200) await workspace(p).locator(`input[aria-label="${label}"][value="${value}"]`).waitFor();
  };
  await field(b, "t (s) row 2", "1.5");
  await field(b, "position row 2", "5.5");
  assert.equal(await b.locator(".figp.away").count(), 1);
  await field(b, "t (s) row 2", "3", 500);
  await choose(a, script);
  await workspace(a)
    .getByRole("tab", { name: /Variables/ })
    .click();
  await row(a, "signal").click();
  await workspace(a).getByRole("tab", { name: "Samples" }).click();
  assert.equal(await workspace(a).getByLabel("t (s) row 2").inputValue(), "1.5");
  assert.equal(await workspace(a).getByLabel("position row 2").inputValue(), "5.5");
  await field(a, "position row 3", "12");
  await workspace(b).locator('input[aria-label="position row 3"][value="12"]').waitFor();
  await choose(a, board);
  await choose(b, board);
  const root = path.dirname(w.here(script));
  const speed = (x: Board) => x.cards.find((c) => c.name === "speed");
  await a.getByRole("button", { name: "Arrange" }).click();
  await a.getByRole("radiogroup", { name: "Size of speed" }).getByRole("radio", { name: "L", exact: true }).click();
  const resized = await onDisk(root, "plots", (x) => speed(x)?.size === "L", "resize");
  await cardOn(a, "speed").focus();
  await a.keyboard.press("ArrowDown");
  await onDisk(root, "plots", (x) => speed(x)?.at?.[1] === (speed(resized)?.at?.[1] ?? 0) + 1, "move");
  await a.getByRole("button", { name: "Done" }).click();
  await cardOn(b, "speed").focus();
  await b.keyboard.press("Delete");
  await cardOn(a, "speed").waitFor({ state: "detached" });
  await b.locator(".board-view").focus();
  await b.keyboard.press("ControlOrMeta+z");
  await cardOn(a, "speed").waitFor();
  await saved(b);
  await b.reload();
  await b.locator(".board-layer-board").waitFor();
  await choose(b, board);
  await b.locator(".board-figure .fig-axis-cell canvas").first().waitFor();
  await b.locator(".board-series canvas").first().waitFor();
  assert.equal(await b.locator(".figp.away").count(), 1);
  await cardOn(b, "speed").waitFor();
  await choose(b, script);
  await editScript(w.here(script))(
    b,
    '@assert signal.t == [0,1.5,2] && signal.value == [2,5.5,12] && speed == 4\nprintln("samples confirmed")',
  );
  await b.keyboard.press("F5");
  await b.locator(".crun pre").getByText("samples confirmed").first().waitFor();
});

async function openCell(p: Page, name: string, index = 0) {
  await row(p, name).dblclick();
  await p.locator(".ve-grid td").nth(index).dblclick();
  return p.locator(".ve-grid input");
}
async function commitCell(p: Page, value: string, status = 200) {
  const input = p.locator(".ve-grid input");
  const reply = p.waitForResponse((r) => r.url().endsWith("/api/values") && r.request().method() === "PUT");
  await input.fill(value);
  await input.press("Enter");
  assert.equal((await reply).status(), status);
  await p.keyboard.press("Escape");
  await p.locator(".ve-window").waitFor({ state: "detached" });
}
test("a variable changed in one browser is the hub's session's, and the other sees it", options, async (t) => {
  const w = await fixture(t, true);
  fs.writeFileSync(w.here(script), "speed = 4\nsamples = [1,2,3]\ngrid = [1.0 2.0; 3.0 4.0]");
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
  await a.keyboard.press("F5");
  for (const p of [a, b]) await shows(p, "speed", "4").waitFor({ timeout: 120000 });
  await openCell(a, "speed");
  await commitCell(a, "17");
  for (const p of [a, b]) await shows(p, "speed", "17").waitFor();
  await drop(a, row(a, "samples"));
  await drop(a, row(a, "grid"), 2);
  await choose(a, board);
  await a.locator(".board-array").nth(1).waitFor();
  await row(b, "samples").click();
  await workspace(b).getByRole("button", { name: "Open…" }).click();
  await b.locator(".ve-grid td").nth(1).dblclick();
  await commitCell(b, "81");
  await a.locator(".board-array td").filter({ hasText: /^81$/ }).first().waitFor();
  await openCell(b, "grid", 2);
  await commitCell(b, "93.5");
  await a.locator(".board-array td").filter({ hasText: /93\.5/ }).first().waitFor();
  await choose(a, script);
  await editScript(w.here(script))(
    a,
    '@assert speed == 17 && samples == [1,81,3] && grid == [1. 2.;93.5 4.]\nprintln("edits confirmed")',
  );
  await a.keyboard.press("F5");
  await b.locator(".crun pre").getByText("edits confirmed").first().waitFor();
});

test("hub command search, people and file locations follow one sign-in", options, async (t) => {
  const w = await fixture(t, false);
  fs.writeFileSync(w.here("Guide.md"), "# Guide\n");
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
  for (const p of [a, b]) {
    await p.locator("header .pb-person").first().waitFor();
    await p.locator(".filesp .file-row .pb-person").first().waitFor();
    await p.locator(".ed .cm-content").focus();
    await p.keyboard.press("ControlOrMeta+k");
    const box = p.getByRole("combobox");
    await box.fill("Switch app");
    await p.locator(".search-box").getByText("Switch app…", { exact: true }).waitFor();
    await p.keyboard.press("Escape");
    await p.keyboard.press("Alt+a");
    await p.locator(".search-box").getByText("Malachite", { exact: true }).waitFor();
    await p.locator(".search-box").getByText("Simplicial", { exact: true }).waitFor();
    await p.keyboard.press("Escape");
    await p.keyboard.press("ControlOrMeta+k");
    await box.fill("secret.jl");
    assert.equal(await p.locator(".search-box").getByText("secret.jl", { exact: true }).count(), 0);
    await box.fill("Guide.md");
    await p.locator(".search-box").getByText("Guide.md", { exact: true }).waitFor();
    await p.keyboard.press("Escape");
  }
});

test("one hub opens notes, flows and scripts with the ordinary switcher", options, async (t) => {
  const w = await fixture(t, false);
  fs.writeFileSync(w.here("Guide.md"), "# Guide\n");
  const { page: a } = await w.signIn("Rae");
  const box = a.locator(".search-box");
  await a.locator(".ed .cm-content").focus();
  await a.keyboard.press("ControlOrMeta+k");
  await box.getByRole("combobox").fill("Guide.md");
  await box.getByText("Guide.md", { exact: true }).click();
  // a note opens here as on the desktop (Settings › Other files), and Malachite is a switch away
  await a.waitForURL(`${w.url}?open=Guide.md`);
  await a.locator(".cm-line").filter({ hasText: "# Guide" }).waitFor();
  for (const [label, app] of [
    ["Malachite", "malachite"],
    ["Simplicial", "simplicial"],
    ["Julix", "julix"],
  ]) {
    await a.locator(".ws-well").first().waitFor();
    await a.keyboard.press("Alt+a");
    await box.getByText(label, { exact: true }).click();
    await a.waitForURL(`${w.base}/${app}/`);
  }
  await a.locator(".ed .cm-content").waitFor();
});

test("a web page of a shared hub opens as its source, with no offer to open it in the browser", options, async (t) => {
  const w = await fixture(t, false);
  fs.writeFileSync(w.here("plot.html"), "<h1>Speed</h1>\n");
  const { page: a } = await w.signIn("Rae");
  await a.locator(".filesp").getByText("plot.html", { exact: true }).click();
  await a.waitForURL(`${w.url}?open=plot.html`);
  await a.locator(".cm-line").filter({ hasText: "<h1>Speed</h1>" }).waitFor();
  assert.equal(await a.getByRole("note", { name: "A web page" }).count(), 0);
  // nor in its menu, in Files and on its tab, nor in Ctrl K
  for (const at of [a.locator(".filesp"), a.locator(".ed").getByRole("tab")]) {
    await at.getByText("plot.html", { exact: true }).click({ button: "right" });
    await a.getByRole("menuitem", { name: /^Rename/ }).waitFor();
    assert.equal(await a.getByRole("menuitem", { name: "Open in browser" }).count(), 0);
    await a.keyboard.press("Escape");
  }
  await a.keyboard.press("ControlOrMeta+k");
  await a.getByRole("combobox").fill("plot.html");
  await a.locator(".search-box").getByText("plot.html", { exact: true }).waitFor();
  assert.equal(await a.getByText("Open in browser").count(), 0);
});

test("a .mo file opens in Articula where that shares the hub too, never in Julix", options, async (t) => {
  const model = "model Tank\n  Real h;\nend Tank;\n";
  const beside = await fixture(t, false, true);
  fs.writeFileSync(beside.here("Tank.mo"), model);
  const { page: a, sockets } = await beside.signIn("Rae");
  assert.equal(await post(a, "join", { window: windowOf(sockets), path: "Tank.mo" }), 404);
  // its address in Julix opens nothing here, and a click on it goes to Articula
  await a.goto(`${beside.url}?open=Tank.mo`);
  await a.getByText("The requested file is unavailable or not shared. Choose an available file from Files.").waitFor();
  assert.equal(await a.locator(".cm-content").count(), 0);
  await a.locator(".filesp").getByText("Tank.mo", { exact: true }).click();
  await a.waitForURL(`${beside.base}/articula/?open=Tank.mo`);
  assert.equal(await a.title(), "Articula");
  assert.equal(fs.readFileSync(beside.here("Tank.mo"), "utf8"), model);
});

test("shared Run cell executes just its saved cell and keeps the ordinary editor toolbar", options, async (t) => {
  const w = await fixture(t, true);
  fs.writeFileSync(w.here(script), '## One\r\nwrite("one.txt","1")\r\n## Two\r\nwrite("two.txt","2")');
  const { page: a } = await w.signIn("Rae");
  const cell = a.locator(".cons .notch-full").getByRole("button", { name: "Run cell", exact: true });
  await saved(a);
  const runtimes = a.locator("header.bar .runtimes-key");
  assert.equal(await runtimes.count(), 1);
  await runtimes.locator("button").click();
  const peek = a.getByRole("dialog", { name: "Runtimes" });
  await peek.getByText("The hub's Julia session, shared with everyone who may run code.").waitFor();
  await peek.locator(".runtime").waitFor();
  assert.match(await peek.locator(".runtime").first().innerText(), /Julia|starting|Precompiling/);
  assert.doesNotMatch(
    await peek.locator(".runtime").first().innerText(),
    /lease|runtime\.sock|\/(home|Users|tmp|var|private|run)\//i,
  );
  await a.keyboard.press("Escape");
  await a.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { runtimeProgress: string[] }).runtimeProgress = seen;
    new MutationObserver(() => {
      const runs = document.querySelectorAll(".crun");
      const text = runs.item(runs.length - 1)?.textContent;
      if (text) seen.push(text);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  assert.equal(
    await a
      .locator(".ed")
      .getByText(/^(Wrap lines|Run file)$/)
      .count(),
    0,
  );
  assert.equal(await a.locator(".ed").getByRole("button", { name: /Run/ }).count(), 0);
  await a.locator(".cm-line").filter({ hasText: "one.txt" }).click();
  await a.keyboard.press("Control+."); // not by hover: a press that comes with the pointer's arrival does nothing
  await cell.click();
  async function result(file: string) {
    for (let i = 0; !fs.existsSync(w.here(file)); i++) {
      assert.ok(i < 1200, await a.locator(".clines").innerText());
      await delay(100);
    }
  }
  await result("one.txt");
  const progress = await a.evaluate(() => (window as unknown as { runtimeProgress: string[] }).runtimeProgress);
  assert.ok(progress.length > 0, "the first run reports progress");
  assert.ok(
    !progress.some((text) => /· running\b[\s\S]*waiting for Julia to start/.test(text)),
    "a run that started no longer reports queued startup",
  );
  assert.equal(fs.existsSync(w.here("two.txt")), false);
  fs.unlinkSync(w.here("one.txt"));
  await a.locator(".cm-line").filter({ hasText: "two.txt" }).click();
  await a.keyboard.press("ControlOrMeta+Enter");
  await result("two.txt");
  assert.equal(fs.existsSync(w.here("one.txt")), false);
  fs.unlinkSync(w.here("two.txt"));

  // Ctrl . opens the ordinary notch; its play key runs the whole file, matching F5.
  const notch = a.locator(".cons .notch");
  if ((await notch.getAttribute("data-open")) !== null) await a.keyboard.press("Escape");
  await a.locator(".cons .notch:not([data-open]) .notch-peek").waitFor();
  await a.keyboard.press("Control+.");
  const controls = notch.locator(".notch-full");
  await controls.getByRole("button", { name: /^Run\b(?! cell)/ }).click();
  await result("one.txt");
  await result("two.txt");
  await a.locator(".crun .run").waitFor({ state: "detached" });

  fs.unlinkSync(w.here("one.txt"));
  fs.unlinkSync(w.here("two.txt"));
  await a.keyboard.press("F5");
  await result("one.txt");
  await result("two.txt");
  await a.locator(".crun .run").waitFor({ state: "detached" });
});

for (const { kind, text, eol } of replacements)
  test(`shared script saves on disk and after reopening: ${kind}`, options, async (t) => {
    const w = await fixture(t, false);
    const [{ page: a, sockets }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
    const selected = async (page: Page) => {
      await page.locator(`.filesp [role=treeitem][aria-selected=true][data-path="${script}"]`).waitFor();
      await page.getByRole("tab", { selected: true }).getByText(script, { exact: true }).waitFor();
    };
    const shows = (page: Page, expected: string) =>
      page.waitForFunction(
        (text) => Array.from(document.querySelectorAll(".ed .cm-line"), (el) => el.textContent).join("\n") === text,
        expected,
      );
    const replies: { status: number; steps: number }[] = [];
    a.on("response", (response) => {
      const request = response.request();
      if (request.method() === "POST" && new URL(response.url()).pathname.endsWith("/steps"))
        replies.push({ status: response.status(), steps: request.postDataJSON().steps.length });
    });
    const observe = (socket: WebSocket) => {
      if (socket.url().includes("/events")) return; // no requests go over an event stream
      const sent = new Map<string, number>();
      socket.on("framesent", ({ payload }) => {
        const frame = JSON.parse(payload.toString()) as SocketMessage;
        if (frame.type === "request" && frame.route === "steps" && Array.isArray(frame.body.steps))
          sent.set(frame.id, frame.body.steps.length);
      });
      socket.on("framereceived", ({ payload }) => {
        const frame = JSON.parse(payload.toString()) as SocketMessage;
        if (frame.type !== "response") return;
        const steps = sent.get(frame.id);
        if (steps === undefined) return;
        sent.delete(frame.id);
        replies.push({ status: frame.status, steps });
      });
    };
    sockets.forEach(observe);
    a.on("websocket", observe);
    t.after(() => {
      const rejected = [...new Set(replies.map(({ status }) => status))].filter((status) => status !== 200);
      if (rejected.length) t.diagnostic(`Rejected script steps returned ${rejected.join(", ")}`);
    });
    await Promise.all([selected(a), selected(b), saved(a), saved(b)]);
    await shows(a, start.slice(1).replaceAll("\r\n", "\n"));
    await a.locator(".ed .cm-content").focus();
    await a.keyboard.press("ControlOrMeta+a");
    if (kind === "131-step typing") {
      assert.equal(text.length, 131);
      for (const key of text) {
        if (key === "\n") await a.keyboard.press("Enter");
        else await a.keyboard.insertText(key);
      }
    } else {
      await a.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: w.origin });
      await a.evaluate((value) => navigator.clipboard.writeText(value), text);
      await a.keyboard.press("ControlOrMeta+v");
    }

    await shows(a, text);
    await saved(a);
    assert.equal(fs.readFileSync(w.here(script), "utf8"), savedBytes(text, eol));
    await shows(b, text);
    await saved(b);
    await Promise.all([selected(a), selected(b)]);
    assert.ok(replies.length > 0);
    assert.ok(
      replies.every(({ status }) => status === 200),
      JSON.stringify(replies),
    );
    assert.equal(
      replies.reduce((sum, reply) => sum + reply.steps, 0),
      kind === "131-step typing" ? 131 : 1,
    );
    for (const page of [a, b]) assert.equal(await page.getByText("Disconnected", { exact: true }).count(), 0);
    await Promise.all([a.context().close(), b.context().close()]);
    const { page: reopened } = await w.signIn("Lee");
    await selected(reopened);
    await shows(reopened, text);
    await saved(reopened);
    assert.equal(fs.readFileSync(w.here(script), "utf8"), savedBytes(text, eol));
    assert.equal(fs.readFileSync(w.here(".hidden/secret.jl"), "utf8"), "hidden = 1");
  });

test("the tab follows a renamed file, and a trashed one offers Restore and Save as", options, async (t) => {
  const w = await fixture(t, false);
  const { page: a } = await w.signIn("Rae");
  await saved(a);
  fs.renameSync(w.here(script), w.here("model.jl"));
  await a.getByText(`${script} is now model.jl`).waitFor();
  await a.waitForURL(`${w.url}?open=model.jl`);
  // trashed in Malachite, by somebody signed in
  const trash = () =>
    a.evaluate(async () => {
      const body = JSON.stringify({ path: "model.jl" });
      const headers = { "content-type": "application/json" };
      return (await fetch("../malachite/api/trash", { method: "POST", headers, body })).status;
    });
  assert.equal(await trash(), 200);
  await a.getByText("Moved to the trash", { exact: true }).waitFor();
  await a.getByRole("button", { name: "Restore", exact: true }).click();
  await saved(a);
  assert.equal(fs.readFileSync(w.here("model.jl"), "utf8"), start);
  assert.equal(await trash(), 200);
  await a.getByRole("button", { name: "Save as…" }).click();
  const box = a.getByRole("dialog");
  await box.getByRole("textbox").fill("kept.jl");
  await box.getByRole("button", { name: "Save", exact: true }).click();
  await a.waitForURL(`${w.url}?open=kept.jl`);
  await saved(a);
  assert.equal(fs.readFileSync(w.here("kept.jl"), "utf8"), start);
  assert.ok(!fs.existsSync(w.here("model.jl")));
});

test(
  "anybody who may edit makes, renames, drops, downloads, trashes and brings back the hub's files",
  options,
  async (t) => {
    const w = await fixture(t, false);
    const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae", null), w.signIn("Sam")]);
    assert.equal(await a.locator(".cm-content").count(), 0);
    const file = (p: Page, name: string) => p.locator(".filesp").getByText(name, { exact: true }).first();
    const choose = async (p: Page, name: string, entry: RegExp) => {
      await file(p, name).click({ button: "right" });
      await p.getByRole("menuitem", { name: entry }).click();
    };
    const answer = async (p: Page, text: string, ok: string) => {
      const box = p.getByRole("dialog");
      await box.getByRole("textbox").fill(text);
      await box.getByRole("button", { name: ok, exact: true }).click();
    };
    const there = async (name: string, present = true) => {
      for (let i = 0; fs.existsSync(w.here(name)) !== present; i++) {
        assert.ok(i < 100, `${name} ${present ? "was not made" : "is still there"}`);
        await delay(100);
      }
    };

    // a folder, and a script in it, which opens
    await a.getByRole("button", { name: "New folder", exact: true }).click();
    await answer(a, "runs", "Create");
    await there("runs");
    await choose(a, "runs", /^New script here/);
    await answer(a, "sweep", "Create");
    await there("runs/sweep.jl");
    await a.waitForURL(`${w.url}?open=runs%2Fsweep.jl`);
    await a.locator(".cm-content").waitFor();
    // the other person sees it, and it opens for both
    await file(b, "runs").click();
    await file(b, "sweep.jl").click();
    await b.locator(".cm-content").waitFor();

    await choose(a, "sweep.jl", /^Rename/);
    await answer(a, "runs/step.jl", "Rename");
    await there("runs/step.jl");
    await there("runs/sweep.jl", false);
    await b.getByText("runs/sweep.jl is now runs/step.jl").waitFor();
    // what was opened in this hub is in File › Open recent, by the name it has now
    await a.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
    await a.getByRole("menuitem", { name: /^Open recent/ }).click();
    await a.getByRole("menuitem", { name: "step.jl" }).waitFor();
    await a.keyboard.press("Escape");
    await a.keyboard.press("Escape");
    await choose(a, "step.jl", /^Duplicate/);
    await there("runs/step-2.jl");

    // a file from the computer, dropped on a folder
    const dropped = await a.evaluateHandle(() => {
      const data = new DataTransfer();
      data.items.add(new File(["t,x\n0,1\n"], "data.csv"));
      return data;
    });
    await file(a, "runs").dispatchEvent("dragover", { dataTransfer: dropped });
    await file(a, "runs").dispatchEvent("drop", { dataTransfer: dropped });
    await there("runs/data.csv");

    const [got] = await Promise.all([a.waitForEvent("download"), choose(a, "data.csv", /^Download/)]);
    assert.equal(got.suggestedFilename(), "data.csv");
    assert.equal(fs.readFileSync(await got.path(), "utf8"), "t,x\n0,1\n");

    await choose(a, "data.csv", /^Move to trash/);
    await there("runs/data.csv", false);
    await a.getByRole("button", { name: "More", exact: false }).first().click();
    await a.getByRole("menuitem", { name: /^Trash \(/ }).click();
    await a.getByRole("dialog").getByRole("button", { name: "Restore" }).first().click();
    await there("runs/data.csv");

    // what nobody gets out with: a path outside the hub, what is under .paperboat, a link that leaves
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "outside-"));
    t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
    fs.writeFileSync(path.join(outside, "private.jl"), "private = 1");
    fs.symlinkSync(outside, w.here("out"), "junction");
    const toml = fs.readFileSync(w.here(".paperboat/hub.toml"), "utf8");
    for (const [route, body] of [
      ["move", { from: "second.jl", to: "../second.jl" }],
      ["move", { from: "second.jl", to: ".paperboat/second.jl" }],
      ["move", { from: "second.jl", to: "out/second.jl" }],
      ["move", { from: ".paperboat/hub.toml", to: "hub.toml" }],
      ["move", { from: "out/private.jl", to: "private.jl" }],
      ["trash", { path: ".paperboat/hub.toml" }],
      ["trash", { path: "out/private.jl" }],
      ["folder", { path: ".paperboat/made" }],
      ["folder", { path: "../made" }],
      ["folder", { path: "out/made" }],
    ] as [string, object][]) {
      const status = await a.evaluate(
        async ({ route, body }) =>
          (
            await fetch(`../malachite/api/${route}`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body,
            })
          ).status,
        { route, body: JSON.stringify(body) },
      );
      assert.ok(status >= 400, `${route} ${JSON.stringify(body)} answered ${status}`);
    }
    for (const p of [".paperboat/x.jl", "../x.jl", "out/x.jl"])
      assert.ok((await post(a, `../malachite/api/upload?path=${encodeURIComponent(p)}`, {})) >= 400, p);
    // (.paperboat/hub.toml itself is read by design: the pages read the hub's settings)
    for (const p of [".paperboat/x.jl", "out/private.jl", "../x"])
      assert.ok((await a.request.get(`${w.base}/malachite/api/raw?path=${encodeURIComponent(p)}`)).status() >= 400, p);
    assert.equal(fs.readFileSync(w.here(".paperboat/hub.toml"), "utf8"), toml);
    assert.deepEqual(fs.readdirSync(outside), ["private.jl"]);
    assert.ok(fs.existsSync(w.here("second.jl")));
  },
);

test(
  "with the permission the desktop's run routes answer a guest, and everybody sees each run and who started it",
  options,
  async (t) => {
    const w = await fixture(t, true);
    const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
    type Ran = { id: string; state: string; by?: string };
    const ask = (p: Page, route: string, body?: object) =>
      p.evaluate(
        async ({ route, body }) => {
          const headers = { "content-type": "application/json" };
          const r = await fetch(route, body ? { method: "POST", headers, body } : {});
          return { status: r.status, body: await r.json() };
        },
        { route, body: body && JSON.stringify(body) },
      );
    const run = async (p: Page, code: string) => {
      const sent = await ask(p, "api/run", { kind: "console", path: "console", code });
      assert.equal(sent.status, 200);
      return (sent.body as Ran).id;
    };
    const ended = async (p: Page, id: string) => {
      for (let i = 0; ; i++) {
        const found = ((await ask(p, "api/runs")).body as Ran[]).find((r) => r.id === id);
        if (found && (found.state === "done" || found.state === "failed")) return found;
        assert.ok(i < 1200, `${id} did not end`);
        await delay(100);
      }
    };
    // Sam's page hears the session as a desktop window does
    await b.evaluate(async () => {
      const { actor } = await (await fetch("access")).json();
      const heard: string[] = [];
      Object.assign(window, { heard });
      const socket = new WebSocket(new URL(`api/events?actor=${actor}`, location.href.replace(/^http/, "ws")));
      socket.onmessage = (e) => {
        for (const line of String(e.data).split("\n")) if (line.startsWith("data: ")) heard.push(line.slice(6));
      };
    });
    const first = await run(a, "shared = 6 * 7");
    assert.deepEqual([(await ended(b, first)).state, (await ended(b, first)).by], ["done", "Rae"]);
    await b.waitForFunction(() =>
      (window as unknown as { heard: string[] }).heard.some(
        (d) => JSON.parse(d).type === "variables" && d.includes("shared"),
      ),
    );
    const value = await ask(b, "api/values?name=shared");
    assert.equal(value.status, 200);
    assert.match(JSON.stringify(value.body), /42/);
    // what a run writes is in the other person's Files at once, with nothing to wake their window
    assert.equal((await ended(b, await run(a, 'write("angle.csv", "t,a\\n0,1\\n")'))).state, "done");
    await b.locator(".filesp").getByText("angle.csv", { exact: true }).waitFor();
    for (const route of ["api/file?path=first.jl", "api/settings", "api/runtimes", "api/hubs", "api/workspace"])
      assert.equal((await ask(a, route)).status, 403, route);
    // a run that waits doesn't start once its person has signed out
    await run(b, "sleep(3)");
    const waiting = await run(a, 'write("after.txt", "1")');
    await signOut(a);
    await a.locator("input[name=name]").waitFor();
    assert.equal((await ended(b, waiting)).state, "failed");
    assert.ok(!fs.existsSync(w.here("after.txt")));
  },
);

test("anybody who may edit copies an installed example into a folder of the hub", options, async (t) => {
  // the host's examples: one, in a folder the CLI reads
  const examples = fs.mkdtempSync(path.join(os.tmpdir(), "gw-examples-"));
  t.after(() => fs.rmSync(examples, { recursive: true, force: true }));
  const demo = path.join(examples, "julix", "demo");
  fs.mkdirSync(path.join(demo, "data"), { recursive: true });
  const toml = 'kind = "julia"\napp = "julix"\nname = "Demo"\ndescription = "A demo"\n';
  for (const [name, text] of Object.entries({ "example.toml": toml, "main.jl": "gain = 2\n", "data/u.csv": "1,2\n" }))
    fs.writeFileSync(path.join(demo, name), text);
  const before = process.env.PAPERBOAT_EXAMPLES_DIR;
  process.env.PAPERBOAT_EXAMPLES_DIR = examples;
  t.after(() => {
    if (before === undefined) delete process.env.PAPERBOAT_EXAMPLES_DIR;
    else process.env.PAPERBOAT_EXAMPLES_DIR = before;
  });
  const w = await fixture(t, false);
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Sam")]);
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+k");
  await a.getByRole("combobox").fill("Open example");
  await a.locator(".search-box").getByText("Open example: Demo", { exact: true }).click();
  const ask = a.getByRole("dialog");
  await ask.getByRole("textbox", { name: "Folder" }).fill("demo");
  await ask.getByRole("button", { name: /^Copy/ }).click();
  await a.locator(".cm-line").filter({ hasText: "gain = 2" }).waitFor();
  assert.equal(fs.readFileSync(w.here("demo/data/u.csv"), "utf8"), "1,2\n");
  await a.getByText("into this hub, at demo").waitFor(); // said as every app says it (paperboat-ui#1038)
  // the other person's list shows it too
  await b.locator(".filesp").getByText("demo", { exact: true }).waitFor();
  // never into a folder that is there
  fs.writeFileSync(w.here("demo/main.jl"), "gain = 3\n");
  await a.keyboard.press("ControlOrMeta+k");
  await a.getByRole("combobox").fill("Open example");
  await a.locator(".search-box").getByText("Open example: Demo", { exact: true }).click();
  await ask.getByRole("textbox", { name: "Folder" }).fill("demo");
  await ask.getByRole("button", { name: /^Copy/ }).click();
  await a.getByText("demo is there already").waitFor();
  assert.equal(fs.readFileSync(w.here("demo/main.jl"), "utf8"), "gain = 3\n");
});

test("a note is typed in at once in Julix and in Malachite, followed, trashed and brought back", options, async (t) => {
  const w = await fixture(t, false);
  fs.writeFileSync(w.here("Guide.md"), "# Guide\n\nfirst\n\nsecond\n\nthird\n");
  fs.writeFileSync(w.here("Closed.md"), "---\nsealed: 2026-12-20\n---\n\nkept as it is\n");
  const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Ada")]);
  for (const p of [a, b]) {
    await p.locator(".filesp").getByText("Guide.md", { exact: true }).click();
    await p.locator(".cm-line").filter({ hasText: "third" }).waitFor();
  }
  // Malachite's own window of it
  const m = await a.context().newPage();
  await m.goto(`${w.base}/malachite/?open=Guide.md`);
  const para = (words: string) => m.locator(".ProseMirror p").filter({ hasText: words });
  await para("third").waitFor();
  const type = async (p: Page, line: string, key: "Home" | "End", words: string) => {
    await p.locator(".cm-line").filter({ hasText: line }).click();
    await p.keyboard.press(key);
    await p.keyboard.type(words, { delay: 60 });
  };
  await para("third").click();
  await m.keyboard.press("End");
  // two people in one line and a third below, all at once
  await Promise.all([
    type(a, "first", "End", " by Rae"),
    type(b, "first", "Home", "Ada: "),
    m.keyboard.type(" and Malachite", { delay: 60 }),
  ]);
  const whole = "# Guide\n\nAda: first by Rae\n\nsecond\n\nthird and Malachite\n";
  const disk = (name: string) => (fs.existsSync(w.here(name)) ? fs.readFileSync(w.here(name), "utf8") : "");
  for (let i = 0; disk("Guide.md") !== whole && i < 100; i++) await delay(100);
  assert.equal(disk("Guide.md"), whole);
  for (const p of [a, b]) {
    for (const line of ["Ada: first by Rae", "third and Malachite"])
      await p.locator(".cm-line").getByText(line, { exact: true }).waitFor();
    await saved(p);
  }
  await para("Ada: first by Rae").waitFor();

  // renamed under them the moment after Malachite wrote it: both follow, and what is typed next goes to the new name only
  const post = (route: string, body: object) =>
    a.evaluate(
      async ({ route, body }) => {
        const headers = { "content-type": "application/json" };
        return (await fetch(route, { method: "POST", headers, body: JSON.stringify(body) })).status;
      },
      { route, body },
    );
  await para("third and Malachite").click();
  await m.keyboard.press("End");
  await m.keyboard.type("!");
  for (let i = 0; !disk("Guide.md").includes("Malachite!") && i < 500; i++) await delay(20);
  // the notice goes by itself, so it is waited for from before the move; the tab and the address keep the new name
  await Promise.all([
    ...[a, b].map((p) => p.getByText("Guide.md is now Notes.md").waitFor()),
    post("../malachite/api/move", { from: "Guide.md", to: "Notes.md" }).then((status) => assert.equal(status, 200)),
  ]);
  for (const p of [a, b]) {
    await p.getByRole("tab", { selected: true }).getByText("Notes.md", { exact: true }).waitFor();
    await p.waitForURL(/\?open=Notes\.md$/);
    assert.equal(await p.locator(".file-strip").count(), 0);
  }
  await type(b, "second", "End", " after");
  for (let i = 0; !disk("Notes.md").includes("second after") && i < 100; i++) await delay(100);
  assert.ok(disk("Notes.md").includes("second after"));
  assert.ok(!fs.existsSync(w.here("Guide.md")));
  await a.locator(".cm-line").getByText("second after", { exact: true }).waitFor();

  assert.equal(await post("../malachite/api/trash", { path: "Notes.md" }), 200);
  for (const p of [a, b]) await p.getByText("Moved to the trash", { exact: true }).waitFor();
  await a.getByRole("button", { name: "Restore", exact: true }).click();
  await b.getByText("Moved to the trash", { exact: true }).waitFor({ state: "hidden" });
  await type(a, "third", "End", " again");
  for (let i = 0; !disk("Notes.md").includes("Malachite! again") && i < 100; i++) await delay(100);
  assert.ok(disk("Notes.md").includes("Malachite! again"));

  // a sealed note is only read
  const closed = disk("Closed.md");
  await a.locator(".filesp").getByText("Closed.md", { exact: true }).click();
  await a.getByText("Sealed: read only").waitFor();
  await a.locator(".cm-line").filter({ hasText: "kept as it is" }).click();
  await a.keyboard.type("x");
  await delay(1000);
  assert.equal(disk("Closed.md"), closed);
});

test(
  "in a note too, another's words that come in between a touch and the editor hearing of it leave the caret there",
  options,
  async (t) => {
    const w = await fixture(t, false);
    fs.writeFileSync(w.here("Guide.md"), "one\ntwo\nthree\n");
    const [{ page: a }, { page: b }] = await Promise.all([w.signIn("Rae"), w.signIn("Ada")]);
    for (const p of [a, b]) {
      await p.locator(".filesp").getByText("Guide.md", { exact: true }).click();
      await p.locator(".cm-line").filter({ hasText: "three" }).waitFor();
    }
    await a.locator(".cm-line").filter({ hasText: "three" }).click();
    await a.keyboard.press("End");
    // a touch moves the caret at once and the editor reads it later: here the note's new text is taken first
    await a.evaluate(() => {
      const json = Response.prototype.json;
      Response.prototype.json = async function () {
        const value = await json.call(this);
        if (String(value?.text).includes("peer ")) {
          Response.prototype.json = json;
          const second = document.querySelectorAll(".cm-line")[1];
          getSelection()!.collapse(document.createTreeWalker(second, NodeFilter.SHOW_TEXT).nextNode()!, 1);
        }
        return value;
      };
    });
    // before the old caret, on its line: the editor has to move that caret, and writes it on the page
    await b.locator(".cm-line").filter({ hasText: "three" }).click();
    await b.keyboard.press("Home");
    await b.keyboard.insertText("peer ");
    await a.locator(".cm-line").filter({ hasText: "peer " }).waitFor();
    await a.keyboard.insertText("!");
    await a.locator(".cm-line").filter({ hasText: "!" }).waitFor();
    assert.deepEqual((await a.locator(".cm-line").allTextContents()).slice(0, 3), ["one", "t!wo", "peer three"]);
  },
);
