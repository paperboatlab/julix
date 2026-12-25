// The line over a script that names packages you don't have (client/useScriptNeeds.tsx), in the browser, with a
// stand-in for Paperboat and paperboatd.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip, startApp } from "./browser.ts";
import { daemon } from "./daemon.ts";
import { setEnv, tempDir } from "./helpers.ts";
import { put } from "./hubFiles.ts";
import { standIn } from "./needsStandIn.ts";
import { listening, portOf } from "./server.ts";

const SCRIPT = "using Example, Compat\nimport CSV: File\nusing LinearAlgebra, .Local, Unknown\nx = 1\n";
const WHY =
  "CSV can't be installed: it conflicts with your packages, or can't be resolved; nothing was changed:\n" +
  "Unsatisfiable requirements detected for package CSV";
const GENERAL = ["Example", "Compat", "CSV", "Extra", "LinearAlgebra"];
const came = (name: string) => ({
  event: "packages.changed",
  kinds: ["julia-package"],
  added: [{ kind: "julia-package", name, version: "1.0.0" }],
});

test("the line says what a script needs, installs one and all, says a refusal, and hides till the script opens again", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-"),
    lab = path.join(tmp, "lab");
  put(lab, "lab.jl", SCRIPT);
  put(lab, "other.jl", "y = 2\n");
  const d = await daemon(tmp);
  let log = "";
  d.on.ps = () => (log ? [{ id: "l1", owner: "cli", mode: "exec", runtime: "julia@1.11.9" }] : []);
  d.on.logs = () => log;
  const app = await startApp(lab, {
    tmp,
    bin: standIn(tmp, { general: GENERAL, fails: { CSV: WHY } }),
    daemon: d.sock,
  });
  const go = (name: string) => fs.writeFileSync(path.join(tmp, `go-${name}`), "");
  try {
    const page = await app.page({ go: false });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${app.url}?open=lab.jl`);
    const line = page.locator(".mid.bay > .needs-notice:first-child");
    const row = (name: string) => line.locator(`[data-need="${name}"]`);
    const says = (text: string) => line.getByText(text).waitFor();
    await says("lab.jl needs 3 packages.");
    await says("It can't run without them.");
    assert.deepEqual(await line.locator("[data-need]").evaluateAll((l) => l.map((e) => e.getAttribute("data-need"))), [
      "Example",
      "Compat",
      "CSV",
    ]);
    assert.match((await row("Example").innerText()).replace(/\s+/g, " "), /Example Julia package isn't installed/);

    // one: how far it is, installed, and its row goes
    await row("Example").getByRole("button", { name: "Install Example" }).click();
    await row("Example").getByText("installing", { exact: true }).waitFor();
    log =
      "  [34da2185] + Compat v4.18.1\n  [aea7be01] + Example v0.5.5\nPrecompiling project...\n   2.0 ms  ✓ Compat\n";
    await row("Example").getByText("installing: compiling 1 of 2").waitFor();
    go("Example");
    await row("Example").getByText("installed", { exact: true }).waitFor();
    log = "";
    await says("lab.jl needs 2 packages.");

    // all: the second waits for the first; a refusal stays on its row, with the whole of it in Details
    await line.getByRole("button", { name: "Install all (2)" }).click();
    await row("CSV").getByText("waits").waitFor();
    await row("Compat").getByText("installing").waitFor();
    assert.equal(await line.getByRole("button", { name: /^Install/ }).count(), 0);
    go("Compat");
    go("CSV");
    await row("CSV")
      .getByText("can't be installed · Unsatisfiable requirements detected for package CSV · nothing was changed")
      .waitFor();
    await says("lab.jl needs 1 package.");
    await says("It can't run without it.");
    await row("CSV").getByRole("button", { name: "Details" }).click();
    const details = page.getByRole("dialog", { name: "CSV can't be installed" });
    await details.getByText("it conflicts with your packages").waitFor();
    await details.getByRole("button", { name: "Close" }).last().click();
    await details.waitFor({ state: "detached" });

    // ×: gone till the script shows again, and then with its Install key again
    await line.getByRole("button", { name: "Hide until the file opens again" }).click();
    await line.waitFor({ state: "detached" });
    await page.getByRole("treeitem", { name: /other\.jl/ }).click();
    await page.locator(".cm-content").getByText("y = 2").waitFor();
    assert.equal(await page.locator(".needs-notice").count(), 0);
    await page.getByRole("treeitem", { name: /lab\.jl/ }).click();
    await row("CSV").getByRole("button", { name: "Install CSV" }).waitFor();

    // a package that comes from elsewhere takes its row, and the line with the last
    const state = path.join(tmp, "state.json");
    const s = JSON.parse(fs.readFileSync(state, "utf8"));
    fs.writeFileSync(state, JSON.stringify({ ...s, installed: [...s.installed, "CSV"] }));
    d.tell(came("CSV"));
    await line.waitFor({ state: "detached" });

    // looked up when the script is saved
    await page.getByRole("treeitem", { name: /other\.jl/ }).click();
    await page.locator(".cm-content").getByText("y = 2").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.insertText("using Extra");
    await page.keyboard.press("ControlOrMeta+s");
    await says("other.jl needs 1 package.");
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
    d.close();
  }
});

test("a shared hub: a guest who may run code sees the line with its keys greyed, one who may not sees none", {
  skip: skip || (process.platform === "win32" && "a Unix socket"),
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-line-guest-");
  const hub = path.join(tmp, "hub"),
    home = path.join(tmp, "share");
  put(hub, ".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  put(hub, "lab.jl", "using Example, Compat\nx = 1\n");
  fs.mkdirSync(home);
  const restore = setEnv({
    PAPERBOAT_BIN: standIn(tmp, { general: GENERAL }),
    PAPERBOAT_HOME: path.join(tmp, "home"),
    XDG_CONFIG_HOME: path.join(tmp, "config"),
  });
  const d = await daemon(tmp);
  const people = new Map<string, Access>();
  const shared = serveShared(
    new Folder(hub, { hub: true }),
    (req) => people.get(req.headers.cookie ?? ""),
    new Control(d.sock, false),
    home,
  );
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}/`;
  const browser = await launch();
  const open = async (name: string, execute: boolean) => {
    people.set(`session=${name}`, { name, color: 1, execute, session: crypto.randomUUID() });
    const context = await browser.newContext();
    await context.addCookies([{ name: "session", value: name, url, httpOnly: true }]);
    const page = await context.newPage();
    const asked: string[] = [];
    page.on("request", (r) => r.url().includes("/api/needs") && asked.push(r.url()));
    await page.goto(`${url}?open=lab.jl`);
    await page.locator(".cm-content").getByText("x = 1").waitFor();
    return { page, asked };
  };
  try {
    const rae = await open("Rae", true);
    const line = rae.page.locator(".needs-notice");
    await line.getByText("lab.jl needs 2 packages.").waitFor();
    await rae.page.getByText("Only the host can install packages.").waitFor();
    for (const name of ["Install Example", "Install Compat", "Install all (2)"])
      assert.ok(await line.getByRole("button", { name }).isDisabled(), name);

    const ada = await open("Ada", false);
    // the host installs one: the guest who may run code is told to look again
    const state = path.join(tmp, "state.json");
    const s = JSON.parse(fs.readFileSync(state, "utf8"));
    fs.writeFileSync(state, JSON.stringify({ ...s, installed: [...s.installed, "Example"] }));
    d.tell(came("Example"));
    await line.getByText("lab.jl needs 1 package.").waitFor();
    assert.equal(await ada.page.locator(".needs-notice").count(), 0);
    assert.deepEqual(ada.asked, []);
  } finally {
    await browser.close();
    shared.close();
    d.close();
    restore();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
