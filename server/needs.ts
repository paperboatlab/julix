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

/** What the folder's Project.toml gives a script: its `[deps]` that the Manifest records, and the project itself. */
export function projectHas(root: string): string[] {
  const manifest = read(path.join(root, "Manifest.toml"));
  const recorded = (n: string) => new RegExp(`^\\s*\\[\\[(deps\\.)?"?${n}"?\\]\\]`, "m").test(manifest);
  const has: string[] = [];
  let section = "";
  for (const line of read(path.join(root, "Project.toml")).split("\n")) {
    section = /^\s*\[+\s*([^\]]*?)\s*\]+/.exec(line)?.[1] ?? section;
    const [, key, value] = /^\s*"?(\w+)"?\s*=\s*(?:"([^"]*)")?/.exec(line) ?? [];
    if (section === "deps" && key && recorded(key)) has.push(key);
    else if (!section && key === "name" && value) has.push(value);
  }
  return has;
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
/** Whether Julia's General registry has a package of just this name. Paperboat keeps what it fetched for a day, and so
 *  does Julix, a "no such package" too; with no connection and nothing kept: no. */
async function inGeneral(name: string): Promise<boolean> {
  const kept = general.get(name);
  if (kept && kept.until > Date.now()) return kept.yes;
  let yes = false;
  try {
    const info = (await paperboat(["package", "info", "julia", name], 30_000)) as { name?: unknown };
    yes = info?.name === name; // it answers another spelling's package too
  } catch (e) {
    if ((e as Refused).extra?.msg !== "paperboat.msg.no-registry-package") return false;
  }
  general.set(name, { yes, until: Date.now() + 24 * 3600_000 });
  return yes;
}

/** Which of `names` a script can't load and Paperboat could install: asked of the session when it can say, else read
 *  from what Paperboat and the folder record. */
export async function missingPackages(root: string, session: JuliaSession, names: string[]): Promise<string[]> {
  const want = offerable(names);
  if (!want.length) return [];
  let there: Set<string>;
  const loadable = await session.loadable(want);
  if (loadable) there = new Set(loadable);
  else there = new Set([...(await installed()), ...projectHas(root)]);
  const missing: string[] = [];
  for (const name of want) if (!there.has(name) && (await inGeneral(name))) missing.push(name);
  return missing;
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

  constructor(control: Control, emit: (e: ServerEvent) => void, every = 1000) {
    this.control = control;
    this.emit = emit;
    this.every = every;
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
      .catch((e) => this.set(name, { state: "failed", why: String((e as Error)?.message ?? e) }));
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

  /** `paperboat addon add`, with what its Julia prints meanwhile read from its leases: the command says nothing. */
  private async addOne(name: string, again: boolean) {
    const leases = () =>
      this.control.call<Lease[]>("ps").then(
        (all) => all.filter((l) => l.owner === "cli" && l.mode === "exec" && l.runtime.startsWith("julia")),
        () => [],
      );
    const before = new Set((await leases()).map((l) => l.id));
    const adding = paperboat(["addon", "add", "julia-package", name], 3600_000);
    let over = false;
    const look = async () => {
      while (!over) {
        await pause(this.every);
        const lease = (await leases()).findLast((l) => !before.has(l.id));
        if (over) break;
        if (!this.work.get(name)?.step) this.set(name, { state: "installing" });
        if (!lease) continue;
        const log = await this.control
          .call<{ text: string }>("logs", { lease: lease.id, tail: 4000 })
          .catch(() => ({ text: "" }));
        const step = progress(log.text);
        if (step && !over && this.work.get(name)?.step !== step) this.set(name, { state: "installing", step });
      }
    };
    // one tried again says it installs only once it has lasted: a refusal comes at once, and the row stays "waits"
    if (!again) this.set(name, { state: "installing" });
    void look();
    try {
      await adding;
    } finally {
      over = true;
    }
  }
}
