// npm run docs:export [-- --check]: what the docs build reads (paperboat-ui docs/export.md), from the code Julix runs:
// the help ids (client/help.ts and the catalogue), the keys and Ctrl K commands (client/commands.ts, with nothing
// open), the settings Julix shows (the kit's schema) and the messages (shared/messages.ts, then the kit's), written to
// docs/export/ and committed. --check (CI): fails when a file differs from what the code makes now, and writes nothing.
// The page's modules are bundled first (esbuild), as the browser gets them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = path.join(import.meta.dirname, "..");
const entry = `
import { KIT_MESSAGES } from "@paperboatlab/ui";
import { docsExport } from "@paperboatlab/ui/export";
import { EDITOR_KEYS, MENUS, julixCommands } from "./client/commands.ts";
import { APP, INTERFACE } from "./client/help.ts";
import { MESSAGES } from "./shared/messages.ts";
const version = JSON.parse(${JSON.stringify(fs.readFileSync(path.join(root, "package.json"), "utf8"))}).version;
const none = () => {};
const on = new Proxy({}, { get: () => none });
// a window with nothing open: what each command is called and needs then
const commands = julixCommands({
  ws: null, ro: false, current: null, preview: null, doc: false, hubs: true, recent: [],
  undo: { files: false, undo: "Undo", redo: "Redo", canUndo: false, canRedo: false },
  editor: { keymap: "standard" }, setEditor: none, shown: () => true, focus: { on: false, onToggle: none }, theme: "system",
  running: false, debugging: false, chosen: 0, examples: [], on,
});
export const files = docsExport({ app: APP, version, commands: [...commands, ...EDITOR_KEYS], menus: MENUS, ids: [...INTERFACE],
  messages: [...MESSAGES], kitMessages: KIT_MESSAGES, pages: { julix: "Julix" } });
`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "julix-docs-export-"));
let files: Record<string, string>;
try {
  const out = path.join(tmp, "export.mjs");
  await build({
    stdin: { contents: entry, resolveDir: root, loader: "ts" }, bundle: true, platform: "node", format: "esm", outfile: out, jsx: "automatic",
    loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty", ".png": "empty", ".svg": "empty" }, logLevel: "error",
  });
  ({ files } = await import(pathToFileURL(out).href));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const dir = path.join(root, "docs", "export");
const stale = Object.entries(files).filter(([name, text]) => { try { return fs.readFileSync(path.join(dir, name), "utf8") !== text; } catch { return true; } });
if (process.argv.includes("--check")) {
  if (stale.length) { console.error(`docs/export is stale (${stale.map(([n]) => n).join(", ")}): run npm run docs:export and commit it`); process.exit(1); }
  console.log("docs/export is as the code makes it");
} else {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  console.log(`docs/export: ${Object.keys(files).join(", ")}`);
}
