// Ctrl K's rows from everywhere, in a browser: what is not installed, with what a click does; an app that is installed; a
// single setting; the guide's pages. Paperboat's list is asked once, and again when paperboatd says that it changed. With
// a Paperboat that has no list the search is what it was. On a shared hub nothing installs and nothing of the host's is
// named. Paperboat, paperboatd and the share are stand-ins. Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { mountShared } from "../server/gateway.ts";
import { launch, skip, startApp } from "./browser.ts";
import { fakeCli, setEnv, tempDir } from "./helpers.ts";

const row = (id: string, more: object = {}) => ({
  id,
  kind: id.split(":")[0],
  label: id.slice(id.indexOf(":") + 1),
  description: "",
  alias: [],
  installed: false,
  from: "built-in",
  ...more,
});
const LIST = [
  row("app:julix", { label: "Julix", installed: true }),
  row("app:malachite", { label: "Malachite", description: "Notes.", alias: ["notebook"], installed: true }),
  row("app:articula", { label: "Articula", description: "Models.", alias: ["modelica"] }),
  row("package:control", { description: "Control blocks.", package: "control" }),
  row("block:control/kalman", { label: "Kalman filter", alias: ["observer"], package: "control" }),
];
const PLAN = {
  dry_run: true,
  ok: true,
  package: { name: "control", version: "0.3.1" },
  addons: [{ kind: "toolkit", name: "control", state: "install", handler: { label: "Simplicial toolkit" } }],
};

/** A hub with one script, and `paperboat` standing in for the real one: `cases` are its commands (a shell `case`). */
function stage(cases: string) {
  const tmp = tempDir("julix-search-"),
    hub = path.join(tmp, "hub"),
    said = path.join(tmp, "said");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h_lab"\nname = "lab"\nschema = 3\n');
  fs.writeFileSync(path.join(hub, "tank.jl"), "level = 1\n");
  fs.writeFileSync(said, "");
  const bin = fakeCli(
    path.join(tmp, "paperboat"),
    `#!/bin/sh\necho "$*" >> '${said}'\ncase "$*" in\n${cases}\n  settings*) echo '{}';;\n  "app list --json") echo '[{"name":"julix","label":"Julix","installed":{},"opens":["jl"]},{"name":"malachite","label":"Malachite","installed":{},"opens":["md"]}]';;\n  *) echo '[]';;\nesac\n`,
  );
  const asked = () => fs.readFileSync(said, "utf8").trim().split("\n");
  return { tmp, hub, bin, asked, lists: () => asked().filter((c) => c === "list --json").length };
}
async function until(what: string, ok: () => boolean | Promise<boolean>, ms = 10_000) {
  for (const end = Date.now() + ms; !(await ok()); await new Promise((r) => setTimeout(r, 50)))
    assert.ok(Date.now() < end, `waited for ${what}`);
}
const rows = (page: Page) => page.locator(".search-row").allTextContents();
async function search(page: Page, text: string) {
  if (!(await page.locator(".search input").count())) await page.keyboard.press("ControlOrMeta+k");
  await page.locator(".search input").fill(text);
  await page.waitForTimeout(100);
  return rows(page);
}

test("Ctrl K lists what is not installed, other apps, single settings and the guide, and installs a package", {
  skip: skip || (process.platform === "win32" && "a Unix socket"),
  timeout: 90_000,
}, async () => {
  const files = tempDir("julix-search-list-"),
    list = path.join(files, "list.json"),
    after = path.join(files, "after.json");
  fs.writeFileSync(list, JSON.stringify(LIST));
  fs.writeFileSync(after, JSON.stringify(LIST.map((r) => ("package" in r ? { ...r, installed: true } : r))));
  const s = stage(
    `  "list --json") cat '${list}';;
  "package install control --dry-run --json") echo '${JSON.stringify(PLAN)}';;
  "package install control --json") cp '${after}' '${list}'; echo '{}';;
  "app open malachite "*) echo '{"url":"http://127.0.0.1:9/"}';;`,
  );
  // paperboatd's place: whoever subscribes is told
  const told = new Set<net.Socket>(),
    sock = path.join(s.tmp, "control.sock");
  const daemon = net.createServer((c) => {
    c.on("error", () => {});
    c.on("close", () => told.delete(c));
    createInterface({ input: c }).on("line", (line) => {
      const m = JSON.parse(line);
      if (m.op === "subscribe") told.add(c);
      c.write(
        `${JSON.stringify({ id: m.id, ok: true, result: m.op === "ps" ? [] : { runtimes: [], instances: [] } })}\n`,
      );
    });
  });
  await new Promise<void>((up) => daemon.listen(sock, up));
  const t = await startApp(s.hub, { tmp: s.tmp, bin: s.bin, daemon: sock });
  try {
    const page = await t.page({ go: false });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${t.url}?open=tank.jl`);
    await page.locator(".cm-content").getByText("level = 1").waitFor();
    await until("the list", () => s.lists() === 1);
    await until("paperboatd followed", () => told.size === 1);

    assert.match((await search(page, "notebook")).join("\n"), /Malachite/);
    assert.match((await search(page, "modelica")).join("\n"), /Articula/);
    await page.locator(".search-help").getByText("Opens Paperboat, where you install it").waitFor();
    assert.match((await search(page, "keep running")).join("\n"), /General/);
    assert.match((await search(page, "getting started")).join("\n"), /Getting started/);
    assert.equal(s.lists(), 1, "asked once: not on a key, nor when the search opens");

    // a block of a package: Julix has no use for it, so it is the package that is offered
    assert.match((await search(page, "kalman"))[0], /Kalman filter.*package control/);
    await page.locator(".search-help").getByText("Installs the package control").waitFor();
    await page.keyboard.press("Enter");
    const offer = page.locator(".dialog").filter({ hasText: "control 0.3.1" });
    await offer.getByRole("button", { name: "Install", exact: true }).click();
    await offer.waitFor({ state: "detached" });
    assert.ok(s.asked().includes("package install control --json"));
    await until("the list asked for again, as this page installed", () => s.lists() === 2);
    assert.ok(!(await search(page, "kalman")).some((r) => r.includes("Kalman")), "it is here now");

    // paperboatd says that the list changed
    fs.writeFileSync(list, JSON.stringify(LIST));
    for (const c of told) c.write(`${JSON.stringify({ event: "list.changed" })}\n`);
    await until("the list asked for once more", () => s.lists() === 3);
    await until("the block again", async () => (await search(page, "kalman")).some((r) => r.includes("Kalman")));

    // another app, on this hub
    await search(page, "malachite");
    await page.locator(".search-row").filter({ hasText: "Malachite" }).first().click();
    await until("the app asked for", () => s.asked().includes(`app open malachite ${s.hub} --no-open --json`));
    assert.deepEqual(errors, []);
  } finally {
    await t.close();
    daemon.close();
    for (const c of told) c.destroy();
    fs.rmSync(files, { recursive: true });
  }
});

test("with a Paperboat that has no list, the search is what it was", { skip, timeout: 60_000 }, async () => {
  const s = stage(
    `  "list --json") echo '{"error": "no command (list) · paperboat help lists them", "msg": "paperboat.msg.no-command"}'; exit 2;;`,
  );
  const t = await startApp(s.hub, { tmp: s.tmp, bin: s.bin });
  try {
    const page = await t.page({ go: false });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${t.url}?open=tank.jl`);
    await page.locator(".cm-content").getByText("level = 1").waitFor();
    await until("the list asked for", () => s.lists() > 0);
    assert.match((await search(page, "tank")).join("\n"), /tank\.jl/);
    await search(page, "install");
    assert.equal(await page.getByText("Not installed", { exact: true }).count(), 0);
    assert.equal(await page.locator(".toast").count(), 0, "nothing is said of it");
    assert.deepEqual(errors, []);
  } finally {
    await t.close();
  }
});

/** Someone's page of a shared hub at `/h/one/julix/`, as Paperboat's gateway serves it: their list, and who else is here. */
async function gateway(port: number, list: object[]) {
  const seen = { lists: 0 };
  const at = (url: string) => url.replace(/^\/h\/one\/julix(?=\/)/, "");
  const headers = (h: http.IncomingHttpHeaders) => ({
    ...h,
    host: `127.0.0.1:${port}`,
    ...(h.origin && { origin: `http://127.0.0.1:${port}` }),
  });
  const server = http.createServer((req, res) => {
    const json = (body: object) => res.setHeader("content-type", "application/json").end(JSON.stringify(body));
    if (req.url === "/h/one/api/launcher/list") {
      seen.lists++;
      return json({ rows: list });
    }
    if (req.url === "/h/one/auth/workspace")
      return json({
        id: "one",
        name: "lab",
        scripts: ["tank.jl"],
        people: [],
        apps: [
          { name: "julix", label: "Julix", opens: ["jl"], installed: true },
          { name: "malachite", label: "Malachite", opens: ["md"], installed: true },
        ],
      });
    if (req.url === "/h/one/malachite/") return res.setHeader("content-type", "text/html").end("<p>the notes</p>");
    if (!req.url?.startsWith("/h/one/julix/")) return res.writeHead(404).end();
    const on = http.request(
      { host: "127.0.0.1", port, path: at(req.url), method: req.method, headers: headers(req.headers) },
      (r) => r.pipe(res.writeHead(r.statusCode!, r.headers)),
    );
    on.on("error", () => res.destroy());
    req.pipe(on);
  });
  server.on("upgrade", (req, socket) => {
    const on = net.connect(port, "127.0.0.1", () => {
      const lines = Object.entries(headers(req.headers)).map(([k, v]) => `${k}: ${v}`);
      on.write(`GET ${at(req.url!)} HTTP/1.1\r\n${lines.join("\r\n")}\r\n\r\n`);
      on.pipe(socket).pipe(on);
    });
    for (const s of [on, socket])
      s.on("error", () => {
        on.destroy();
        socket.destroy();
      });
  });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  return {
    seen,
    url: `http://127.0.0.1:${(server.address() as net.AddressInfo).port}/h/one/julix/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

// a guest edits the hub, and runs code where the host lets them (an example, which is read only, is never shared here):
// neither installs, nor finds what the host has
for (const execute of [false, true])
  test(`a guest who may edit${execute ? " and run code" : ""} finds nothing to install and nothing of the host's`, {
    skip,
    timeout: 60_000,
  }, async () => {
    const secret = row("package:thesis-secret", { installed: true, package: "thesis-secret" });
    const s = stage(`  "list --json") echo '${JSON.stringify([secret])}';;`);
    const restore = setEnv({
      PAPERBOAT_BIN: s.bin,
      PAPERBOAT_HOME: path.join(s.tmp, "home"),
      PAPERBOAT_RUNTIME_DIR: path.join(s.tmp, "run"),
      PAPERBOATD: path.join(s.tmp, "no-paperboatd"),
    });
    const person = { actor: "ada", name: "Ada", color: 1, session: crypto.randomUUID() };
    fs.mkdirSync(path.join(s.tmp, "share"));
    const mount = await mountShared(s.hub, { execute, home: path.join(s.tmp, "share") }, () => person);
    // a share that told more than it must would still get no row
    const hub = await gateway(mount.port, [...LIST, secret]);
    const browser = await launch();
    try {
      for (const [method, at] of [
        ["GET", "list"],
        ["POST", "apps/page"],
        ["POST", "launcher"],
        ["POST", "examples/install"],
      ]) {
        const r = await fetch(`${hub.url}api/${at}`, {
          method,
          headers: { "content-type": "application/json", origin: new URL(hub.url).origin },
          body: method === "POST" ? JSON.stringify({ app: "malachite", page: "apps", package: "control" }) : undefined,
        });
        assert.equal(r.status, 403, at);
      }
      const page = await (await browser.newContext()).newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(`${hub.url}?open=tank.jl`);
      await page.locator(".cm-content").getByText("level = 1").waitFor();
      await until("the guest's own list", () => hub.seen.lists > 0);
      for (const word of ["kalman", "control", "articula", "thesis", "install"]) {
        const found = await search(page, word);
        assert.ok(!found.some((r) => /Kalman|package control|^Articula|thesis/.test(r)), `${word}: ${found}`);
        assert.equal(await page.getByText("Not installed", { exact: true }).count(), 0, word);
      }
      // what is a guest's as well: the app shared in the hub, a setting, a page of the guide
      await until("the other app", async () => (await search(page, "notebook")).some((r) => r.includes("Malachite")));
      assert.match((await search(page, "getting started")).join("\n"), /Getting started/);
      assert.match((await search(page, "text size")).join("\n"), /Interface scale/);
      assert.equal(s.lists(), 0, "the host's own list is never asked for a guest");
      await search(page, "notebook");
      await page.locator(".search-row").filter({ hasText: "Malachite" }).first().click();
      await page.waitForURL("**/h/one/malachite/");
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      hub.close();
      mount.close();
      restore();
      fs.rmSync(s.tmp, { recursive: true, force: true });
    }
  });
