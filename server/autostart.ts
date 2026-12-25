// Opening a folder never runs code that comes from it; a person's own first run does. Julia starts by itself only when
// everything that decides what it loads is as it was at the last start a person asked for on this computer, and no
// package comes from a folder inside it, or inside the hub it is in (that code changes without the Manifest saying so).
// What was asked for is kept in $PAPERBOAT_HOME/julix-started.json, on the computer and outside every folder.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseToml } from "@paperboatlab/ui/board/file";
import { readStore, writeStore } from "./store.ts";

/** The files of a project Julia and Pkg read to decide what loads, and how. */
const DECIDES = /^(julia)?(project|manifest(-v\d+(\.\d+)*)?|localpreferences|artifacts)\.toml$/i;
const STORE = "julix-started.json";
/** The folders remembered, the newest kept. */
const MAX = 500;

export type JuliaInputs = {
  /** Each deciding file the folder holds: the hash of its bytes. */
  files: Record<string, string>;
  /** Code from a folder inside it would load, or what would load can't be told. */
  ownCode: boolean;
};

const within = (dir: string, p: string) => p === dir || p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
/** Where `p` leads; of a path that isn't there yet, where its nearest folder leads. */
function real(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    const up = path.dirname(p);
    return up === p ? p : path.join(real(up), path.basename(p));
  }
}
/** Whether `p` is in the folder or holds it, as written or where a link leads. */
const inside = (root: string, p: string) => [p, real(p)].some((x) => within(root, x) || within(x, root));

/** Every string in a TOML value, with the key it stands under. */
function* strings(v: unknown, key = ""): Generator<[string, string]> {
  if (typeof v === "string") yield [key, v];
  else if (Array.isArray(v)) for (const x of v) yield* strings(x, key);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) yield* strings(x, k);
}

/** The folder a repository's address is, when it is on this computer; null: it is fetched from elsewhere. */
function localRepo(url: string): string | null {
  if (/^file:/i.test(url)) {
    try {
      return fileURLToPath(url);
    } catch {
      return ".";
    }
  }
  return /^([a-z][\w+.-]*:\/\/|[\w.-]+@[\w.-]+:)/i.test(url) ? null : url;
}

/** Where "inside" ends for `root`: the hub it is in (the nearest folder of it or above with a hub's own file), else
 *  itself. */
function hubAround(root: string): string {
  for (let dir = root; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, ".paperboat", "hub.toml"))) return dir;
    if (dir === path.dirname(dir)) return root;
  }
}

/** Whether the file `name`, holding `text`, makes Julia load code from the folder `root` or its hub. */
function loadsOwnCode(root: string, name: string, text: string): boolean {
  let toml: Record<string, unknown>;
  try {
    toml = parseToml(text);
  } catch {
    return true; // what it names can't be told
  }
  const hub = hubAround(root);
  const folder = (value: string) => inside(hub, path.resolve(root, value));
  const repo = (value: string) => {
    const at = localRepo(value);
    return at !== null && folder(at);
  };
  // a preference can name a library or a program: one that is in the folder is the folder's code
  const names = (value: string) => {
    const at = path.resolve(root, value);
    const found = fs.statSync(at, { throwIfNoEntry: false });
    return !!found && (/[/\\]/.test(value) || found.isFile()) && inside(hub, at);
  };
  const kind = name.toLowerCase().replace(/^julia(?=project|manifest|localpreferences|artifacts)/, "");
  if (kind.startsWith("project")) {
    // the folder is itself a package (its src/ is precompiled with it), or a workspace of packages
    if (("name" in toml && "uuid" in toml) || "workspace" in toml) return true;
    if ([...strings(toml.sources)].some(([k, v]) => (k === "path" ? folder(v) : k === "url" && repo(v)))) return true;
    return [...strings(toml.preferences)].some(([, v]) => names(v));
  }
  if (kind.startsWith("manifest"))
    return [...strings(toml)].some(([k, v]) => (k === "path" ? folder(v) : k === "repo-url" && repo(v)));
  return kind.startsWith("localpreferences") && [...strings(toml)].some(([, v]) => names(v));
}

/** What decides what Julia loads in `root`, as it is now. */
export function juliaInputs(root: string): JuliaInputs {
  const files: Record<string, string> = {};
  let ownCode = false;
  let present: string[] = [];
  try {
    present = fs
      .readdirSync(root)
      .filter((n) => DECIDES.test(n))
      .sort();
  } catch {
    ownCode = true;
  }
  for (const name of present) {
    try {
      const bytes = fs.readFileSync(path.join(root, name));
      files[name] = createHash("sha256").update(bytes).digest("hex");
      ownCode ||= loadsOwnCode(root, name, bytes.toString("utf8"));
    } catch {
      ownCode = true;
    }
  }
  return { files, ownCode };
}

type Kept = Record<string, { files: Record<string, string>; at: number }>;
const kept = (): Kept => {
  const folders = readStore(STORE)?.folders;
  return folders && typeof folders === "object" ? folders : {};
};

/** Whether Julia may start in `root` with nobody asking; `changed`: the deciding files that differ from the last start
 *  a person asked for. A folder never started has none. */
export function startsByItself(root: string): { ok: boolean; changed: string[] } {
  const now = juliaInputs(root);
  const last = kept()[root]?.files;
  const changed = last
    ? [...new Set([...Object.keys(last), ...Object.keys(now.files)])].filter((n) => last[n] !== now.files[n]).sort()
    : [];
  return { ok: !!last && !changed.length && !now.ownCode, changed };
}

/** A person asked for a start that loads what `root` holds now. */
export function rememberStart(root: string) {
  const others = Object.entries(kept())
    .filter(([r]) => r !== root)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX - 1);
  const folders = Object.fromEntries([[root, { files: juliaInputs(root).files, at: Date.now() }], ...others]);
  try {
    writeStore(STORE, { version: 1, folders });
  } catch (e) {
    console.error(`julix: ${STORE}: ${(e as Error).message}`); // Julia then waits for a run the next time
  }
}
