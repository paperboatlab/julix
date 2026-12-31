// The hubs (paperboat#16, plans/2026-11-25_14-55_hub_standard.md §3): Malachite's, learned from
// `paperboat hub list --json` when the page asks (the well, Connect to a hub, a file opened from outside).
// No Malachite, no hub: a CLI that is missing, fails or has no `hub` command means no hubs, and the page says nothing.
// The examples (paperboat#72, #75) come from the same CLI: `paperboat example list --app julix`, `example open <id>`
// (in place, in a new window whose banner offers a copy) and `example copy <id> --to <folder> --open`.
import { execFile } from "node:child_process";
import path from "node:path";
import { hubAt as ownHubAt, hubToml, HubUnreadable as Unread, isTrustedHub } from "@paperboatlab/ui/app-server";
import { say } from "../shared/messages.ts";
import type { HubInfo } from "../shared/types.ts";
import { FolderError } from "./folder.ts";

const PLACES = new Set<string>(["local", "google-drive", "onedrive", "dropbox", "icloud"]);

/** `paperboat <args> --json` ($PAPERBOAT_BIN, else on PATH; no shell), its output parsed; rejects on any failure, the
 *  error's `extra` what the CLI said with it (an example's `install`, paperboat#296). `stop` ends it early. */
export function paperboat(args: string[], timeout = 10_000, input?: string, stop?: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const p = execFile(
      process.env.PAPERBOAT_BIN || "paperboat",
      [...args, "--json"],
      { timeout, maxBuffer: 4 << 20, signal: stop },
      (err, out, errOut) => {
        if (err) {
          // with --json the CLI says why as {error} on stdout
          let said: Record<string, unknown> = {};
          try {
            said = JSON.parse(out) ?? {};
          } catch {
            /* not JSON */
          }
          const why = said.error;
          return reject(
            Object.assign(
              new Error(typeof why === "string" ? why : String(errOut).trim().split("\n").pop() || err.message),
              { extra: said },
            ),
          );
        }
        try {
          resolve(JSON.parse(out));
        } catch {
          reject(new Error(`paperboat ${args.join(" ")}: not JSON`));
        }
      },
    );
    // one that doesn't end when asked to is killed
    stop?.addEventListener("abort", () => setTimeout(() => p.kill("SIGKILL"), 5000).unref(), { once: true });
    // a patch of any size on stdin (no argv limit); else nothing to read
    if (input !== undefined) {
      p.stdin?.on("error", () => {});
      p.stdin?.end(input);
    } else p.stdin?.end();
  });
}

/** A paperboat command's refusal, in its own words (hubs, examples, packages, settings, the Launcher), as a 502. */
export const cliFailed = (e: unknown) =>
  new FolderError(say("julix.msg.paperboat-failed", { error: String((e as Error)?.message ?? e) }), 502);

/** The CLI for Make a package (server/make.ts): its refusal in its own words, as a 502. */
export const cli = (timeout: number) => (args: string[]) =>
  paperboat(args, timeout).catch((e) => {
    throw cliFailed(e);
  });

/** A hub's own file can't be read just now (the system said no, it is busy, the file is empty; or, in a folder the hub
 *  list has, it names no id): the folder may be a hub on a cloud or network drive that has not loaded it yet. A 503
 *  naming the hub and why; never a plain folder. */
export class HubUnreadable extends FolderError {
  readonly dir: string;
  constructor(dir: string, name: string, why: string) {
    super(say("julix.msg.hub-unreadable", { name, why }), 503);
    this.dir = dir;
  }
}

/** A hub on the hub list whose folder has no `.paperboat/hub.toml`, which a drive may not have loaded yet: a 410 naming
 *  it; never a plain folder. */
export class HubLost extends FolderError {
  constructor(name: string) {
    super(say("julix.msg.not-a-hub", { name }), 410);
  }
}

/** Why a folder the hub list has, and in which hubAt finds no hub, is not opened: its hub.toml is there and names no id
 *  (HubUnreadable), or the list too says it has none (HubLost). Else undefined: it opens as a plain folder, as does
 *  every folder the list hasn't got. */
export const halfHub = (dir: string, listed: HubInfo) => {
  if (hubToml(dir) !== undefined) return new HubUnreadable(dir, listed.name, "the file has no id");
  return listed.notHub ? new HubLost(listed.name) : undefined;
};

/** The hub a folder is by its own `.paperboat/hub.toml`, as every app reads it (the kit's hubAt, paperboat#751), in three
 *  answers: a hub; `undefined` when the file is not there, or names no id (a folder of notes with its own settings is no
 *  hub); unreadable, a thrown `HubUnreadable` naming the hub (`name`, else the folder's) and why.
 *  Never a plain folder for a hub that can't be read. Read from the folder, never from `hub list`: a list that is slow,
 *  fails or calls the hub missing (a hub on a synced drive, its files busy) must not turn the hub into a plain folder,
 *  and a list never makes a hub of a folder without the file (a folder with only `.malachite/` is a plain folder). */
export function hubAt(dir: string, name = path.basename(dir)): { id: string; name: string; path: string } | undefined {
  try {
    return ownHubAt(dir);
  } catch (e) {
    throw e instanceof Unread ? new HubUnreadable(dir, name, e.why) : e;
  }
}

/** Whether `dir` is a hub the user trusts: Paperboat's list has its id and its real folder. A plain folder, and a hub whose
 *  file can't be read, is not. Julix only reads the list. */
export function trusted(dir: string): boolean {
  try {
    return isTrustedHub(hubAt(dir)?.id, dir);
  } catch {
    return false;
  }
}

/** The nearest folder holding `p` (a file's whole path) that is a hub by its own hub.toml (hubAt), unless `skip` says
 *  to pass it by (an example's). A hub whose file can't be read is thrown (HubUnreadable), not climbed past. */
export function hubAbove(p: string, skip: (dir: string) => boolean = () => false) {
  for (let dir = path.dirname(p); ; dir = path.dirname(dir)) {
    const h = skip(dir) ? undefined : hubAt(dir);
    if (h) return h;
    if (path.dirname(dir) === dir) return undefined;
  }
}

/** The hubs this machine knows, or [] without Malachite, or when the list takes longer than `within`. */
export async function hubs(within?: number): Promise<HubInfo[]> {
  const list = await paperboat(["hub", "list"], within).catch(() => null);
  if (!Array.isArray(list)) return [];
  return list
    .filter((h) => h && typeof h.id === "string" && typeof h.path === "string")
    .map((h) => ({
      id: h.id,
      path: h.path,
      name: typeof h.name === "string" && h.name ? h.name : h.path.split(/[\\/]/).pop(),
      shown: typeof h.shown === "string" ? h.shown : h.path,
      place: PLACES.has(h.place) ? h.place : "local",
      ...(h.missing ? { missing: true } : {}),
      ...(h.notHub === true ? { notHub: true } : {}),
      ...(typeof h.problem === "string" && h.problem ? { problem: h.problem } : {}),
      ...(Array.isArray(h.conflicts) && h.conflicts.length ? { conflicts: h.conflicts.length } : {}),
    }));
}

/** An example as `example list` gives it (paperboat#72); `root`: the folder the examples are in (paperboat#85, v0.2.0-beta.9).
 *  A package's (paperboat#296) has its `package` and `version`; one of a package you don't have, `source` "index", has
 *  no path. */
export type Example = {
  id: string;
  app: string;
  kind: string;
  name: string;
  description: string;
  path: string;
  root?: string;
  source?: string;
  package?: string;
  version?: string;
  index?: string;
};

const word = (v: unknown) => (typeof v === "string" && v ? v : undefined);

/** Julix's examples, or [] without the CLI (or with one that fails): Julix works without Paperboat. With `--index`
 *  (paperboat#296) the examples of packages you don't have come too; a CLI before it lists only what is installed. */
export async function examples(): Promise<Example[]> {
  const list = await paperboat(["example", "list", "--app", "julix", "--index"], 60_000) // the first list may fetch the examples
    .catch(() => paperboat(["example", "list", "--app", "julix"], 60_000))
    .catch(() => null);
  if (!Array.isArray(list)) return [];
  return list
    .filter((e) => e && typeof e.id === "string" && typeof e.name === "string")
    .map((e) => {
      const x: Example = {
        id: e.id,
        name: e.name,
        app: String(e.app ?? "julix"),
        kind: String(e.kind ?? "julix"),
        description: String(e.description ?? ""),
        path: String(e.path ?? ""),
      };
      for (const k of ["root", "source", "package", "version", "index"] as const) if (word(e[k])) x[k] = e[k];
      return x;
    });
}

const packageName = (name: string) => {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name)) throw new Error(`no package ${JSON.stringify(name)}`);
  return name;
}; // a name, never an option

/** What installing `name` would do (`package install <name> --dry-run`): the kit's ExampleOffer lists what it adds. */
export const packagePlan = (name: string) => paperboat(["package", "install", packageName(name), "--dry-run"], 60_000);

/** Installs the package `name` from the indexes, as every install (paperboat#296: an example's offer). Rejects with the CLI's error.
 *  `hub`: your open hub, which the package is then listed in too (Paperboat 0.19.1 and newer: listsInHubs). */
export const installPackage = (name: string, hub?: string) =>
  paperboat(["package", "install", packageName(name), ...(hub ? ["--hub", hub] : [])], 30 * 60_000);

const exampleId = (id: string) => {
  if (!/^[\w.]+(\/[\w.-]+)*$/.test(id)) throw new Error(`no example ${JSON.stringify(id)}`);
  return id;
}; // an id, never an option

/** Opens an example where it is (its checkout or GitHub's cache), in a new window; `to`: the folder it was opened
 *  from, where its banner's Copy goes. Rejects with the CLI's error. */
export async function openExample(id: string, to?: string): Promise<unknown> {
  return paperboat(["example", "open", exampleId(id), ...(to ? ["--to", to] : [])], 60_000);
}

/** Copies an example into `to` (an absolute folder) and opens the copy in a new window. Rejects with the CLI's error. */
export async function copyExample(id: string, to: string): Promise<unknown> {
  return paperboat(["example", "copy", exampleId(id), "--to", to, "--open"], 60_000);
}

/** Dry run or run of updating or installing an app while it is open (`paperboat app update|install <app> --reopen`). */
export function appReopen(
  action: "update" | "install",
  app: string,
  opts: { dry?: boolean; example?: string } = {},
): Promise<unknown> {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(app)) throw new Error(`no app ${JSON.stringify(app)}`);
  const args = ["app", action, app, "--reopen"];
  if (opts.dry) args.push("--dry-run");
  else if (opts.example) args.push("--example", exampleId(opts.example));
  return paperboat(args, opts.dry ? 60_000 : 120_000);
}

/** The apps and their installation status beside Julix (paperboat app list) with the file types each opens, asked at most every 10 s. */
let appsSeen: { at: number; list: { name: string; label: string; opens: string[]; installed: boolean }[] } | undefined;
export async function workspaceApps() {
  if (!appsSeen || Date.now() - appsSeen.at > 10_000) {
    const all = (await paperboat(["app", "list"]).catch(() => [])) as {
      name: string;
      label: string;
      installed: unknown;
      opens?: string[];
    }[];
    appsSeen = {
      at: Date.now(),
      list: all.map((a) => ({ name: a.name, label: a.label, opens: a.opens ?? [], installed: Boolean(a.installed) })),
    };
  }
  return appsSeen.list;
}
