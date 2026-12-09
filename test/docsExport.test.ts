// The docs export and the help ids (paperboat-ui docs/export.md): every id the page or the server uses is exported and
// every exported id is used; the converted code paths take their words from the catalogue (shared/messages.ts), never
// inline; docs/export/ is as the code makes it; F1's URL. The F1 key itself, in the page: f1.test.ts.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { MESSAGES, say } from "../shared/messages.ts";

const root = path.join(import.meta.dirname, "..");
const read = (dir: string) =>
  fs
    .readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => ({ file: `${dir}/${f}`, text: fs.readFileSync(path.join(root, dir, f), "utf8") }));
const client = read("client"),
  server = read("server");
const helpTs = client.find((f) => f.file === "client/help.ts")!.text;
/** INTERFACE's ids, read from client/help.ts (it imports the kit, which node doesn't load as it is). */
const iface = [
  ...helpTs.matchAll(/\{ id: "(julix\.(?:panel|page|dialog)\.[a-z0-9-]+)", kind: "(\w+)", title: "([^"]+)" \}/g),
].map((m) => ({ id: m[1], kind: m[2], title: m[3] }));

test("every panel, page and dialog id is used by the page, and every one the page uses is exported", () => {
  assert.ok(iface.length >= 20, "INTERFACE read from client/help.ts");
  const used = new Set<string>();
  for (const { file, text } of client) {
    if (file === "client/help.ts") continue;
    for (const m of text.matchAll(/HELP(?:\.([a-z]+)|\["([a-z-]+)"\])/g)) used.add(m[1] ?? m[2]);
    // an id is always HELP.<name>, never typed out
    assert.doesNotMatch(text, /"julix\.(panel|page|dialog)\./, `${file} types an id out: use HELP`);
  }
  const names = new Set(iface.map((e) => e.id.split(".")[2]));
  assert.deepEqual(
    [...used].filter((n) => !names.has(n)),
    [],
    "used, not in INTERFACE",
  );
  assert.deepEqual(
    [...names].filter((n) => !used.has(n)),
    [],
    "in INTERFACE, used nowhere",
  );
});

test("every message id the page or the server uses is in the catalogue, and every one in it is used", () => {
  const ids = new Set<string>(MESSAGES.map((m) => m.id));
  const used = new Set<string>();
  for (const { file, text } of [...client, ...server, { file: "shared", text: "" }]) {
    for (const m of text.matchAll(/"(julix\.msg\.[a-z0-9-]+)"/g)) {
      assert.ok(ids.has(m[1]), `${file}: ${m[1]} isn't in shared/messages.ts`);
      used.add(m[1]);
    }
  }
  assert.deepEqual(
    [...ids].filter((id) => !used.has(id)),
    [],
    "in the catalogue, used nowhere",
  );
});

test("the catalogue: ids of the form, said once, meaning and fix, every {value} declared and used", () => {
  const seen = new Set<string>();
  for (const m of MESSAGES) {
    assert.match(m.id, /^julix\.msg\.[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(!seen.has(m.id), `${m.id} twice`);
    seen.add(m.id);
    assert.ok(m.meaning.length > 10 && m.fix.length > 5, `${m.id}: meaning and fix`);
    const holes = new Set([...`${m.title} ${"detail" in m ? m.detail : ""}`.matchAll(/\{(\w+)\}/g)].map((x) => x[1]));
    const params = new Set(Object.keys(("params" in m ? m.params : undefined) ?? {}));
    assert.deepEqual([...holes].sort(), [...params].sort(), `${m.id}: its {values} and params`);
  }
  assert.deepEqual(say("julix.msg.save-failed", { name: "a.jl", error: "disk full" }), {
    id: "julix.msg.save-failed",
    title: "Couldn't save a.jl",
    detail: "disk full · the text stays in the editor",
  });
});

test("no inline words left where the messages come from: toasts, refusals, paperboatd, packages", () => {
  for (const { file, text } of client) {
    // a toast is a catalogue message (toast(id, …)); a server's news keeps the server's words (e.title)
    assert.doesNotMatch(text, /show\(\{[^)]*\btitle:\s*[`"']/, `${file}: a toast with its own words`);
  }
  for (const { file, text } of server) {
    assert.doesNotMatch(text, /new (Folder|Control|Package)Error\(\s*[`"']/, `${file}: an error with its own words`);
    assert.doesNotMatch(text, /send\(res, \d+, \{ error: [`"']/, `${file}: a refusal with its own words`);
    assert.doesNotMatch(text, /title: [`"'][A-Za-z]/, `${file}: a note with its own words`);
  }
});

test("docs/export is as the code makes it, and holds every id", () => {
  execFileSync(process.execPath, [path.join(root, "scripts/docs-export.ts"), "--check"], { cwd: root, stdio: "pipe" });
  const dir = path.join(root, "docs/export");
  const help = JSON.parse(fs.readFileSync(path.join(dir, "help-ids.json"), "utf8"));
  assert.equal(help.schema, "paperboat-help-ids/1");
  assert.equal(help.app, "julix");
  const ids = help.ids.map((e: { id: string }) => e.id);
  assert.deepEqual(
    ids.slice(0, iface.length),
    iface.map((e) => e.id),
    "the interface first, in window order",
  );
  for (const m of MESSAGES) assert.ok(ids.includes(m.id), m.id);
  for (const k of ["kit.msg.failed", "kit.msg.copied"]) assert.ok(ids.includes(k), k);
  const keys = JSON.parse(fs.readFileSync(path.join(dir, "keys.json"), "utf8")).keys as {
    keys: string;
    command: string;
    where: string;
    from?: string;
  }[];
  assert.ok(keys.some((k) => k.keys === "F9" && k.command === "kernel.bp" && k.where === "editor"));
  assert.ok(keys.some((k) => k.keys === "Ctrl ," && k.command === "file.settings" && k.from === "kit"));
  // F1's entry says what it does in both places: Julia's docs in the script, the Interface reference on a panel or dialog
  const f1 = keys.find((k) => k.keys === "F1") as { does?: string } | undefined;
  assert.match(f1?.does ?? "", /In the script or the console line: Julia's docs\./);
  assert.match(f1?.does ?? "", /On a panel or dialog: its page in the Interface reference/);
  const commands = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8")).commands as {
    id: string;
    label: string;
    menu: string[];
    when?: string;
  }[];
  assert.deepEqual(
    commands.find((c) => c.id === "kernel.run"),
    {
      id: "kernel.run",
      label: "Run the script",
      menu: ["Kernel"],
      keys: ["F5", "Ctrl Shift Enter"],
      when: "a .jl script is open",
    },
  );
  // the themes sit under the View menu's Theme heading, as the bar shows them (the Doc bot, julix#175)
  for (const t of ["light", "dark", "system"])
    assert.deepEqual(commands.find((c) => c.id === `view.theme.${t}`)?.menu, ["View", "Theme"], t);
  assert.ok(
    !commands.some((c) => c.id === "view.search" || c.id.startsWith("example:")),
    "not the quiet ones, not one per example",
  );
  const settings = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8")).settings as {
    key: string;
    values?: unknown[];
    range?: unknown;
  }[];
  // the editor's size is what Settings › Editor offers (the kit's one list), not a range it doesn't
  const size = settings.find((s) => s.key === "editor.fontSize");
  assert.deepEqual([size?.values, size?.range], [[11, 12, 12.5, 13, 14, 15, 16], undefined]);
  assert.ok(settings.some((s) => s.key === "editor.keymap") && !settings.some((s) => s.key.startsWith("malachite.")));
  const messages = JSON.parse(fs.readFileSync(path.join(dir, "messages.json"), "utf8")).messages as {
    id: string;
    from: string;
  }[];
  assert.ok(
    messages.some((m) => m.from === "server") &&
      messages.some((m) => m.from === "page") &&
      messages.some((m) => m.from === "kit"),
  );
});

test("the server's refusal names its message; the docs version is next in a checkout", async () => {
  const os = await import("node:os");
  const { serve, DOCS_VERSION } = await import("../server/main.ts");
  const { Control } = await import("../server/control.ts");
  assert.equal(DOCS_VERSION, "next");
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-docs-")));
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(cli, `#!/usr/bin/env node\nconsole.log(process.argv[2] === "settings" ? "{}" : "[]");\n`, {
    mode: 0o755,
  });
  const env = {
    PAPERBOAT_HOME: process.env.PAPERBOAT_HOME,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME,
    PAPERBOAT_BIN: process.env.PAPERBOAT_BIN,
  };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  process.env.XDG_CONFIG_HOME = path.join(tmp, "config");
  process.env.PAPERBOAT_BIN = cli;
  const { server, ready } = serve(ws, 0, new Control(path.join(tmp, "control.sock"), false));
  await new Promise((r) => server.once("listening", r));
  try {
    await ready;
    const at = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const w = await (await fetch(`${at}/api/workspace`)).json();
    assert.equal(w.docs, "next");
    const r = await fetch(`${at}/api/file?path=${encodeURIComponent("gone.jl")}`);
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: "gone.jl not found", id: "julix.msg.file-not-found" });
  } finally {
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
