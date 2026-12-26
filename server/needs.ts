// The packages a script names (client/scriptNames.ts) that this session couldn't load, and installing them: Paperboat's
// own way, `paperboat addon add julia-package <name>`, for the person and in every folder, one after the other. A new
// package is ready in the session that runs (paperboat#258).
import fs from "node:fs";
import path from "node:path";
import type { Control, Lease } from "./control.ts";
import { paperboat } from "./hubs.ts";
import type { JuliaSession } from "./session.ts";
import type { Install, ServerEvent } from "../shared/types.ts";

/** Julia's own packages (its standard library), Main, Base and Core, and the two that come with Julix, which have a
 *  message of their own: none is ever offered. test/e2e.test.ts holds the list against the Julia it runs. */
export const BUILT_IN = new Set(
  `Main Base Core JulixBase JulixPlot ArgTools Artifacts Base64 CRC32c CompilerSupportLibraries_jll Dates
  DelimitedFiles Distributed Downloads FileWatching Future GMP_jll InteractiveUtils LazyArtifacts LibCURL LibCURL_jll
  LLD_jll LLVMLibUnwind_jll LibGit2 LibGit2_jll LibSSH2_jll LibUV_jll LibUnwind_jll Libdl LinearAlgebra Logging MPFR_jll Markdown MbedTLS_jll
  Mmap MozillaCACerts_jll NetworkOptions OpenBLAS_jll OpenLibm_jll PCRE2_jll Pkg Printf Profile REPL Random SHA
  Serialization SharedArrays Sockets SparseArrays Statistics StyledStrings SuiteSparse SuiteSparse_jll TOML Tar Test
  UUIDs Unicode Zlib_jll dSFMT_jll libLLVM_jll libblastrampoline_jll nghttp2_jll p7zip_jll`.split(/\s+/),
);

/** Of the names a page sends, those that could be a package to install; never an option of the command. */
export const offerable = (names: string[]) =>
  [...new Set(names)].filter((n) => /^[A-Za-z][A-Za-z0-9_]*$/.test(n) && !BUILT_IN.has(n)).slice(0, 100);

const read = (file: string) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
};

// Julia's own names, in its order (base/loading.jl): the project file, then its manifest, one for this version first
const PROJECTS = ["JuliaProject.toml", "Project.toml"];
const MANIFEST = /^(Julia)?Manifest-v\d+\.\d+\.toml$/;

function manifestOf(root: string, named: string | undefined, version: string | undefined): string {
  const there = (name: string) => fs.existsSync(path.join(root, name));
  const minor = version?.split(".").slice(0, 2).join(".");
  // with no version to go by (paperboatd isn't up), any version's, the newest first
  const versioned = minor
    ? [`JuliaManifest-v${minor}.toml`, `Manifest-v${minor}.toml`]
    : (there(".") ? fs.readdirSync(root) : [])
        .filter((n) => MANIFEST.test(n))
        .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  const found = [...(named ? [named] : []), ...versioned, "JuliaManifest.toml", "Manifest.toml"].find(there);
  return found ? read(path.join(root, found)) : "";
}

/** What the folder's project gives a script: its `[deps]` that the manifest records, and the project itself.
 *  `version`: the Julia's that reads them. */
export function projectHas(root: string, version?: string): string[] {
  const project = PROJECTS.map((n) => path.join(root, n)).find((f) => fs.existsSync(f));
  if (!project) return [];
  const has: string[] = [];
  const deps: string[] = [];
  let manifest: string | undefined;
  let section = "";
  for (const line of read(project).split("\n")) {
    section = /^\s*\[+\s*([^\]]*?)\s*\]+/.exec(line)?.[1] ?? section;
    const [, key, value] = /^\s*"?(\w+)"?\s*=\s*(?:"([^"]*)")?/.exec(line) ?? [];
    if (section === "deps" && key) deps.push(key);
    else if (!section && key === "name" && value) has.push(value);
    else if (!section && key === "manifest") manifest = value;
  }
  const recorded = manifestOf(root, manifest, version);
  return [...has, ...deps.filter((n) => new RegExp(`^\\s*\\[\\[(deps\\.)?"?${n}"?\\]\\]`, "m").test(recorded))];
}

/** The user's installed `julia-package` add-ons, by name; none when Paperboat can't say. */
async function installed(): Promise<Set<string>> {
  const list = await paperboat(["addon", "list", "julia-package"], 30_000).catch(() => []);
  return new Set(
    (Array.isArray(list) ? list : []).filter((a) => (a?.state ?? "installed") === "installed").map((a) => a?.name),
  );
}

type Refused = Error & { extra?: { msg?: unknown } };

const general = new Map<string, { yes: boolean; until: number }>();
const said = new Set<unknown>();
/** The page says nothing when the registry can't be asked (no network, GitHub's limit used up): the server's log says
 *  why, once for each reason. */
function couldNotAsk(name: string, e: Refused) {
  const reason = e.extra?.msg ?? e.message.replaceAll(name, "…");
  if (said.has(reason)) return;
  said.add(reason);
  console.error(`julix: missing packages aren't offered, Julia's General registry couldn't be asked: ${e.message}`);
}
/** The names on their way: one is asked once at a time. */
const asking = new Map<string, Promise<boolean | undefined>>();
/** Whether Julia's General registry has a package of just this name; undefined: it couldn't be asked. Paperboat keeps
 *  what it fetched for a day, and so does Julix, a "no such package" too. */
function inGeneral(name: string): Promise<boolean | undefined> {
  const kept = general.get(name);
  if (kept && kept.until > Date.now()) return Promise.resolve(kept.yes);
  const on = asking.get(name) ?? askGeneral(name).finally(() => asking.delete(name));
  asking.set(name, on);
  return on;
}
/** Paperboat's first fetch of the registry can take longer than a lookup waits: the command goes on, so that the next
 *  look has what it fetched. */
async function askGeneral(name: string): Promise<boolean | undefined> {
  let yes = false;
  try {
    const info = (await paperboat(["package", "info", "julia", name], 5 * 60_000)) as { name?: unknown };
    yes = info?.name === name; // it answers another spelling's package too
  } catch (e) {
    if ((e as Refused).extra?.msg !== "paperboat.msg.no-registry-package") {
      couldNotAsk(name, e as Refused);
      return undefined;
    }
  }
  general.set(name, { yes, until: Date.now() + 24 * 3600_000 });
  return yes;
}

/** Names asked of Paperboat side by side. */
const AT_ONCE = 4;

/** What a lookup found: the packages that are missing, and `unknown` when a name couldn't be asked or the time ran out,
 *  so that it is worth another look. */
export type Missing = { missing: string[]; unknown?: true };

/** Which of `names` a script can't load and Paperboat could install, in the script's order: asked of the session when it
 *  can say, else read from what Paperboat and the folder record. After `within`, what was found by then. */
export async function missingPackages(
  root: string,
  session: JuliaSession,
  names: string[],
  within = 30_000,
): Promise<Missing> {
  const want = offerable(names);
  if (!want.length) return { missing: [] };
  const until = Date.now() + within;
  const missing = new Set<string>();
  const open = new Set(want); // the names nothing is known of yet
  const look = async () => {
    const loadable = await session.loadable(want);
    const there = new Set(
      loadable ?? [...session.could, ...(await installed()), ...projectHas(root, await session.juliaVersion())],
    );
    for (const n of want) if (there.has(n)) open.delete(n);
    const ask = [...open];
    const next = async () => {
      for (let n = ask.shift(); n && Date.now() < until; n = ask.shift()) {
        const has = await inGeneral(n);
        if (has === undefined) continue;
        if (has) missing.add(n);
        open.delete(n);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
  };
  let timer: NodeJS.Timeout | undefined;
  const end = new Promise<void>((r) => {
    timer = setTimeout(r, within);
  });
  await Promise.race([look(), end]).finally(() => clearTimeout(timer));
  return { missing: want.filter((n) => missing.has(n)), ...(open.size ? { unknown: true } : {}) };
}

/** One lookup at a time for each asker (a script in a window): one asked for meanwhile waits, and a newer one takes its
 *  place (both are answered with what the newer finds). */
export class OneAtATime<T> {
  private askers = new Map<string, { answer: Promise<T>; next?: { look: () => Promise<T>; answer: Promise<T> } }>();

  run(asker: string, look: () => Promise<T>): Promise<T> {
    const going = this.askers.get(asker);
    if (!going) return this.start(asker, look);
    if (going.next) going.next.look = look;
    else {
      const next = { look } as { look: () => Promise<T>; answer: Promise<T> };
      const then = () => this.start(asker, next.look);
      next.answer = going.answer.then(then, then);
      going.next = next;
    }
    return going.next.answer;
  }

  private start(asker: string, look: () => Promise<T>): Promise<T> {
    const entry: { answer: Promise<T>; next?: { look: () => Promise<T>; answer: Promise<T> } } = { answer: look() };
    this.askers.set(asker, entry);
    const over = () => {
      if (this.askers.get(asker) === entry && !entry.next) this.askers.delete(asker);
    };
    entry.answer.then(over, over);
    return entry.answer;
  }
}

/** Where `paperboat addon add` is, from what its Julia has printed: "downloading", then "compiling 31 of 48" (of the
 *  packages its Manifest gains, those compiled; Julia says no total until the end). */
export function progress(log: string): string | undefined {
  const text = log.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]|\\r`, "g"), "");
  const at = text.lastIndexOf("Precompiling");
  if (at >= 0) {
    const added = [...text.matchAll(/\[[0-9a-f]{8}\] [+↑↓] (\w+)/g)].map((m) => m[1]);
    const want = new Set(added.filter((n) => !BUILT_IN.has(n))); // the standard library's are compiled already
    const done = [...text.slice(at).matchAll(/✓ (\w+)$/gm)].filter((m) => want.has(m[1])); // not "A → BExt"
    return want.size ? `compiling ${done.length} of ${want.size}` : "compiling";
  }
  if (/^\s*Installed \S+ /m.test(text)) return "downloading";
  return undefined;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms).unref());

/** The installs a server has asked for, one after the other. Another window's server has its own: Paperboat lets one
 *  command change its things at a time, and what is installed by then isn't installed again. */
export class Installs {
  private work = new Map<string, Install>();
  private queue: Promise<unknown> = Promise.resolve();
  private closed = false;
  private control: Control;
  private emit: (e: ServerEvent) => void;
  /** How often the running install's log is read, and a refused one tried again. */
  private every: number;
  /** How long an install may go without a new line in its log before it is stopped. */
  private stall: number;

  constructor(control: Control, emit: (e: ServerEvent) => void, every = 1000, stall = 10 * 60_000) {
    this.control = control;
    this.emit = emit;
    this.every = every;
    this.stall = stall;
  }

  /** The installs of these names that are on their way, for a page that opens or looks up meanwhile. */
  state(names: string[]): Record<string, Install> {
    return Object.fromEntries(names.flatMap((n) => (this.work.has(n) ? [[n, this.work.get(n) as Install]] : [])));
  }

  add(name: string) {
    if (this.work.has(name)) return; // it is on its way
    this.set(name, { state: "waits" });
    this.queue = this.queue
      .then(() => this.install(name))
      .catch((e) =>
        this.set(name, {
          state: "failed",
          why: String((e as Error)?.message ?? e),
          ...(e instanceof Stalled ? { again: true } : {}),
        }),
      );
  }

  close() {
    this.closed = true;
  }

  /** Tells every page; an install that is over is forgotten here (a page keeps what it was told). */
  private set(name: string, install: Install) {
    const was = this.work.get(name);
    if (was?.state === install.state && was.step === install.step) return;
    if (install.state === "done" || install.state === "failed") this.work.delete(name);
    else this.work.set(name, install);
    this.emit({ type: "install", name, install });
  }

  private async install(name: string) {
    for (let again = false; !this.closed; again = true) {
      if ((await installed()).has(name)) return this.set(name, { state: "done" });
      try {
        await this.addOne(name, again);
        return this.set(name, { state: "done" });
      } catch (e) {
        if ((e as Refused).extra?.msg !== "paperboat.msg.command-running") throw e;
        this.set(name, { state: "waits" });
        await pause(this.every * 3);
      }
    }
  }

  /** `paperboat addon add`, with what its Julia prints meanwhile read from its leases: the command says nothing. One
   *  whose log gets no new line for `stall` is stopped. */
  private async addOne(name: string, again: boolean) {
    const leases = () =>
      this.control.call<Lease[]>("ps").then(
        (all) => all.filter((l) => l.owner === "cli" && l.mode === "exec" && l.runtime.startsWith("julia")),
        () => [],
      );
    const before = new Set((await leases()).map((l) => l.id));
    const stop = new AbortController();
    const adding = paperboat(["addon", "add", "julia-package", name], 3600_000, undefined, stop.signal);
    let over = false;
    let lines = "";
    let since = Date.now();
    const look = async () => {
      while (!over) {
        await pause(this.every);
        const lease = (await leases()).findLast((l) => !before.has(l.id));
        if (over) break;
        if (!this.work.get(name)?.step) this.set(name, { state: "installing" });
        const log = lease
          ? await this.control
              .call<{ text: string }>("logs", { lease: lease.id, tail: 4000 })
              .catch(() => ({ text: "" }))
          : { text: "" };
        const whole = log.text.slice(0, log.text.lastIndexOf("\n") + 1);
        if (whole && whole !== lines) {
          lines = whole;
          since = Date.now();
        } else if (Date.now() - since >= this.stall) stop.abort();
        const step = progress(log.text);
        if (step && !over && this.work.get(name)?.step !== step) this.set(name, { state: "installing", step });
      }
    };
    // one tried again says it installs only once it has lasted: a refusal comes at once, and the row stays "waits"
    if (!again) this.set(name, { state: "installing" });
    void look();
    try {
      await adding;
    } catch (e) {
      throw stop.signal.aborted ? new Stalled(this.stall) : e;
    } finally {
      over = true;
    }
  }
}

class Stalled extends Error {
  constructor(after: number) {
    super(`stopped: nothing new in its log for ${Math.round(after / 60_000)} minutes`);
  }
}
