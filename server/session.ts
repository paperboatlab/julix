// Code runs in one Julia session lease for the workspace (paperboat-runtime/0 session mode: a live
// namespace, as a REPL is). Julix runs no code itself: it asks paperboatd for the lease and speaks the
// protocol. A run is a file, a cell, a line or an expression; what it displays as an image becomes a
// figure, kept in `figures/<run>/` of Julix's folder (`.julix/`; a hub's `.paperboat/julix/`) with the run's record beside it. An example (read-only, server/examples.ts)
// runs in a read-only lease (a write into it fails, paperboat#85) and in a scratch copy, so what its code writes
// beside itself (`out/`) works and never lands in it; its figures go to scratch too.
import fs from "node:fs";
import path from "node:path";
import { rememberStart, startsByItself } from "./autostart.ts";
import type { Control, Lease } from "./control.ts";
import { Figures, KEEP } from "./figures.ts";
import { type Folder, FolderError } from "./folder.ts";
import { SERIES_CHANNELS, channelLabel, validMeta, seriesWidth } from "../shared/series.ts";
import { julia } from "./julia.ts";
import { juliaState, sharedEngine } from "./peek.ts";
import { Runtime, RuntimeError } from "./runtime.ts";
import {
  depsVolumes,
  developJulixPlot,
  hasJulixPlot,
  installJulixPlotPackage,
  julixBaseFirst,
  lists,
  instantiate,
  missing,
  userHasJulixPlot,
  withComes,
  PackageError,
} from "./packages.ts";
import { newsNote, packageNews, usedKinds } from "./changes.ts";
import { say } from "../shared/messages.ts";
import { MESH_NEEDS, meshLine } from "../shared/meshes.ts";
import { elementType, type Num, readNum } from "../shared/numbers.ts";
import {
  type Breakpoint,
  FIGURE,
  type Kind,
  type Output,
  type Paused,
  type Run,
  type SeriesChannel,
  type SeriesEdit,
  type SeriesMeta,
  type ServerEvent,
  type SessionState,
  type Values,
  type Variable,
  type Waits,
} from "../shared/types.ts";

const PACKAGE_KINDS = usedKinds();

/** The element type the variable editor keeps: an integer type or Float16, Float32, Float64 as the variable's own type
 *  says it (Vector{Int8}, Matrix{Float32}, UInt64); anything else (a Bool, a range of Float64) is written as Float64. */
export function editedType(type: string): string {
  const of = elementType(type);
  return /^(U?Int(8|16|32|64|128)?|BigInt|Float(16|32|64))$/.test(of) ? of : "Float64";
}

/** The Julia code that sets variable `name` (of `type`) to what the variable editor sends: a number, a vector or a matrix
 *  of `Num`s. Each is written as the literal it is: an integer's digits exactly (Int64's typemax, a BigInt), NaN, Inf and
 *  -Inf as Julia's own, a float as JS says it (an integer type takes it rounded). */
export function valueCode(name: string, type: string, value: Num | null | (Num | null)[] | (Num | null)[][]): string {
  const T = editedType(type);
  const integer = /^(U?Int|BigInt)/.test(T);
  const lit = (x: Num | null): string => {
    if (x === null || x === "NaN") return "NaN";
    if (x === "Inf" || x === "-Inf") return x;
    if (typeof x === "string") return x; // an integer's digits
    if (!Number.isFinite(x)) return x > 0 ? "Inf" : x < 0 ? "-Inf" : "NaN";
    if (integer) return BigInt(Math.round(x)).toString();
    const t = String(x);
    return t.includes(".") || /e/i.test(t) ? t : `${t}.0`;
  };
  const code = !Array.isArray(value)
    ? `${T}(${lit(value)})`
    : Array.isArray(value[0])
      ? `${T}[${(value as (Num | null)[][]).map((r) => r.map(lit).join(" ")).join("; ")}]`
      : `${T}[${(value as (Num | null)[]).map(lit).join(", ")}]`;
  return `Core.eval(@__MODULE__, :(${name} = ${code}));`;
}

/** What values.jl printed, read: s<scalar>[<tab><its text in Julia>], v<vector>, m<columns>;<rows>, or a time series as t<times> and, for each
 *  channel, a line "<label>\t<unit>" and a line of its values. The S form carries JSON metadata before the time and channel lines. */
export function parseValues(text: string): Values | null {
  const list = (s: string | undefined) => (s ? s.split(",").map(readNum) : []);
  if (text.startsWith("S")) {
    const [json, times, ...cols] = text.slice(1).split("\n");
    try {
      const meta: SeriesMeta = JSON.parse(json);
      if (
        !validMeta(meta) ||
        ![seriesWidth(meta.shape), Math.min(SERIES_CHANNELS, seriesWidth(meta.shape))].includes(cols.length)
      )
        return null;
      const t = list(times);
      const channels = cols.map((col, i) => ({
        label: channelLabel(meta, i),
        unit: meta.unit ?? undefined,
        values: col ? col.split(",").map((x) => (x === "missing" || x === "-0.0" ? x : readNum(x))) : [],
      }));
      return channels.every((c) => c.values.length === t.length) ? { kind: "series", meta, t, channels } : null;
    } catch {
      return null;
    }
  }
  if (text.startsWith("s")) {
    const [value, shown] = text.slice(1).split("\t"); // the number, then Julia's own text for it
    return { kind: "scalar", value: readNum(value), ...(shown ? { text: shown } : {}) };
  }
  if (text.startsWith("v")) return { kind: "vector", values: list(text.slice(1)) };
  if (text.startsWith("t")) {
    const [times, ...rest] = text.slice(1).split("\n");
    const channels: SeriesChannel[] = [];
    for (let i = 0; i + 1 < rest.length; i += 2) {
      const [label, unit] = rest[i].split("\t");
      channels.push({ label, ...(unit ? { unit } : {}), values: list(rest[i + 1]) });
    }
    return channels.length ? { kind: "series", t: list(times), channels } : null;
  }
  const m = /^m(\d+);(.*)$/s.exec(text);
  if (!m) return null;
  const cols = Number(m[1]),
    all = list(m[2]),
    rows: Num[][] = [];
  for (let i = 0; i < all.length; i += cols) rows.push(all.slice(i, i + cols));
  return { kind: "matrix", rows };
}

/** A variable as another app takes it (Simplicial's live variables, paperboat/0 `Variable`): a matrix by its rows. */
export type SharedVariable = {
  name: string;
  type: "number" | "boolean" | "text" | "matrix";
  value?: number | boolean | string;
  note?: string;
};
/** Arrays up to this many values are shared whole; a larger one goes with a note instead (as Squero MX did). */
export const LIVE_LIMIT = 4096;
/** A name a station variable can have (Simplicial's `valid_variable_name`; the engine checks the rest). */
const STATION_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** A start nobody asked for whose folder changed while it was on its way: it ends, and Julia waits (autostart.ts). */
class Overtaken extends Error {
  constructor() {
    super("Julia didn't start: the packages changed");
  }
}

/** Whether who asked for a shared hub's run may still have it run: they are signed in, and may run code. */
export type Permit = () => boolean;
/** Stops a run that may not start or go on, by throwing. */
type Guard = () => void;

/** `source`: the file the session last entered (enter), `cell` its absolute path there. */
type Session = { lease: Lease; rt: Runtime; source?: string; cell?: string };
/** A Julia string literal: JSON's escapes, and `$` taken literally. */
const jl = (s: string) => JSON.stringify(s).replaceAll("$", "\\$");
/** A variable of the session's namespace, by name. */
const ref = (name: string) => `getfield(@__MODULE__, Symbol(${jl(name)}))`;

export function seriesCode(name: string, patch: SeriesEdit) {
  return julia("series-edit", { NAME: jl(name), PATCH: jl(JSON.stringify(patch)) });
}

const INTERRUPT_GRACE_MS = 3000;
/** How often a run's new output goes to the page (heavy printing: a few events a second, not one per chunk). */
const OUTPUT_MS = 50; // after an interrupt with no reply, the session restarts (paperboat docs/runtime.md)
const OWNER = (f: Pick<Folder, "root">) => `julix:${f.root}`;

/** The names a results file's variable may have, the first that is free (server/julia/load-results.jl): the file's own name
 *  as Julia can spell it, then with a number after it. */
export function resultsNames(file: string): string[] {
  const stem = path.posix.basename(file).replace(/\.pbr$/i, "");
  const word = stem
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}_]+/gu, "_")
    .replace(/^_+|_+$/g, "");
  const name = /^\p{L}/u.test(word) ? word : `results${word && `_${word}`}`;
  return [name, ...Array.from({ length: 98 }, (_, i) => `${name}_${i + 2}`)];
}

/** The session's lease. The folder the user opened is theirs: its scripts write into it (`save("figure.svg", fig)`, a
 *  CSV), as the user, beside the script (`policy.writable_project`, as Articula's omc asks; the owner, 2026-12-08).
 *  An example opened in place is read-only instead (`readonly`, paperboat#85). */
export const sessionLease = (f: Pick<Folder, "root" | "readOnly">) => ({
  runtime: "julia",
  mode: "session",
  project: f.root,
  owner: OWNER(f),
  ...(f.readOnly ? { readonly: true } : { policy: { writable_project: true } }),
});

/** What a new session runs before it says it is ready (#43), so the first run doesn't pay Julia's compile time:
 *  JulixPlot loaded (not bound: the script's own `using` stays the one that brings its names) and a figure drawn
 *  and shown as a run's would be (2D and 3D, the figure MIME the page draws), a few values shown as a run and
 *  the variables list show them, and the folder's `cd` every run starts with; then the variables are listed.
 *  Quiet: what it prints and shows goes nowhere. A folder without JulixPlot warms the rest. */
export const WARMUP = julia("warmup");

/** Code from line `line` (1-based) keeps its line numbers in tracebacks: the lines above become blank. */
export const atLine = (code: string, line: number) => "\n".repeat(Math.max(0, line - 1)) + code;

/** `clear()` and `clc()` (MATLAB's, and the old Julix's JulixBase): a statement of its own at the top level (at the
 *  start of its line) ends a part of the run. After it, `clear` starts the session afresh (no variables; the rest of
 *  the run defines its own), `clc` clears the console. The parts keep their lines, `line` 1-based in `code`.
 *  ponytail: a line, not Julia's parse: one inside a function or a string at the start of a line counts too. */
export function splitAt(code: string): { code: string; line: number; then?: "clear" | "clc" }[] {
  const parts: { code: string; line: number; then?: "clear" | "clc" }[] = [];
  let start = 0;
  const lines = code.split("\n");
  lines.forEach((text, i) => {
    const m = /^(clear|clc)\(\s*\)\s*;?\s*(#.*)?$/.exec(text.replace(/\r$/, ""));
    if (!m) return;
    // biome-ignore lint/suspicious/noThenProperty: `then` is the verb after the part (clear or clc); a part is never awaited
    parts.push({ code: lines.slice(start, i).join("\n"), line: start + 1, then: m[1] as "clear" | "clc" });
    start = i + 1;
  });
  parts.push({ code: lines.slice(start).join("\n"), line: start + 1 });
  return parts;
}

/** The line (from 1) of a part's first statement, past blank lines and comments (`#= =#` nest); 0 when it has none. */
export function firstLine(code: string): number {
  let depth = 0;
  for (const [i, text] of code.split("\n").entries()) {
    let rest = text.trim();
    while (rest) {
      if (depth || rest.startsWith("#=")) {
        const mark = /#=|=#/.exec(rest);
        if (!mark) break;
        depth += mark[0] === "#=" ? 1 : -1;
        rest = rest.slice(mark.index + 2).trim();
      } else if (rest.startsWith("#")) break;
      else return i + 1;
    }
  }
  return 0;
}

/** A debug run across its parts (evalParts), each an eval of its own: what the person set while it runs goes on into
 *  the next. `next`: a step or a Pause not reached yet. */
type Debugging = { breakpoints: Breakpoint[]; next?: "step" | "pause"; stopped?: boolean };

/** `include` in the session's namespace, as a module's own: the runtime's (a bare `Module(:Session)`) has none. */
const INCLUDE =
  "isdefined(@__MODULE__, :include) || Core.eval(@__MODULE__, :(include(p::AbstractString) = Base.include(@__MODULE__, p); include(f::Function, p::AbstractString) = Base.include(f, @__MODULE__, p)))";

/** A run's setup: its code starts in its file's folder in the workspace (the lease mounts the workspace); an
 *  example's (`scratch`) in the same folder in a copy of it the session makes once, in its own temp folder (a tmpfs
 *  in a container), so what the code writes beside itself stays out of the example and goes with the session.
 *  It prints the file's absolute path there, which the run then gives as its cell, so `@__DIR__` and `@__FILE__`
 *  are the file's own, and sets it as the path a relative `include` resolves against, as `julia file.jl` does
 *  (even after the code `cd`s). The console (`file` null) is a REPL: it includes from the folder it is in. */
export function enter(source: string, scratch = false): string {
  const base = scratch
    ? 'get!(ENV, "JULIX_SCRATCH") do; d = joinpath(mktempdir(), basename(ENV["PAPERBOAT_PROJECT"])); cp(ENV["PAPERBOAT_PROJECT"], d); d; end'
    : 'ENV["PAPERBOAT_PROJECT"]';
  const dir = source === "console" ? "" : path.posix.dirname(source) === "." ? "" : path.posix.dirname(source);
  const cd = `${INCLUDE}; cd(joinpath(${base}, ${jl(dir)}))`;
  return source === "console"
    ? `${cd}; delete!(task_local_storage(), :SOURCE_PATH); nothing`
    : `${cd}; let p = joinpath(pwd(), ${jl(path.posix.basename(source))}); task_local_storage(:SOURCE_PATH, p); print(p); end`;
}

/** What an `eval` answers: its value's displays, and whether a debug run was stopped. */
type EvalResult = { data: Record<string, string> | null; stopped?: boolean };

/** What a run prints and shows, on its way to the page: `output` events with only what is new (stream text run
 *  together), at most every OUTPUT_MS; the whole run goes with each change of its state (queued, running, done). */
class RunOutput {
  private run: Run;
  private emit: (e: ServerEvent) => void;
  private store: Figures;
  private fresh: Output[] = [];
  private later?: NodeJS.Timeout;
  /** How many figures the run has shown. */
  figures = 0;

  constructor(run: Run, emit: (e: ServerEvent) => void, store: Figures) {
    this.run = run;
    this.emit = emit;
    this.store = store;
  }

  put(o: Output) {
    for (const list of [this.run.outputs, this.fresh]) {
      const last = list.at(-1);
      if (o.type === "stream" && last?.type === "stream" && last.name === o.name) last.text += o.text;
      else list.push({ ...o });
    }
    this.later ??= setTimeout(() => this.flush(), OUTPUT_MS);
  }

  flush() {
    clearTimeout(this.later);
    this.later = undefined;
    if (this.fresh.length) this.emit({ type: "output", run: this.run.id, outputs: this.fresh });
    this.fresh = [];
  }

  /** The run as it is now (after what is new). */
  send() {
    this.flush();
    this.emit({ type: "run", run: this.run });
  }

  /** What Julix couldn't keep of the run, said in its output. */
  notKept(what: string, e: unknown) {
    this.put({ type: "stream", name: "stderr", text: `${what} isn't saved: ${(e as Error).message}\n` });
  }

  /** An image or JulixPlot figure the run showed, as its next figure; false when `data` holds none. */
  figure(data: Record<string, string>, seq?: number) {
    let mime: string | undefined;
    try {
      mime = this.store.save(this.run.id, this.figures + 1, data, seq);
    } catch (e) {
      this.notKept("the figure", e);
      return true;
    }
    if (!mime) return false;
    this.put({ type: "figure", n: ++this.figures, mime });
    return true;
  }

  /** `clc()`: the console starts empty from here. */
  clc() {
    this.run.outputs = [];
    this.fresh = [];
  }
}

let seq = 0;
const runId = () =>
  `${new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-")}-${(++seq).toString().padStart(3, "0")}`;

export class JuliaSession {
  private session?: Promise<Session>;
  private queue: Promise<unknown> = Promise.resolve();
  running?: Run;
  /** The debug run's stop, while it waits (for a page that opens later than the event). */
  paused?: Paused;
  private debugging?: Debugging;
  /** A shared hub's runs, each with whether its person may still have it (withdraw). */
  private permits = new WeakMap<Run, Permit>();
  /** This session's runs, newest last (the console after a page reload); a new session starts empty. */
  runs: Run[] = [];
  variables: Variable[] = [];
  /** Whether Julia is up, for a page that opens later than the event that said so. */
  state: SessionState = "stopped";
  /** Public runtime identity only. Lease IDs, process details and startup logs stay on the host. */
  runtimeInfo?: { version?: string; backend: string };
  /** Why the last session didn't start (the page offers Retry); cleared when one starts. */
  error?: string;
  /** Everything Julia's package manager printed, when it is what stopped the last start: the console shows it. */
  log?: string;

  private folder: Folder;
  private control: Control;
  /** A lease still starting: its runtime ending rejects the wait for its socket (no two-minute freeze). */
  private starting = new Map<string, (e: Error) => void>();
  private emit: (e: ServerEvent) => void;
  /** The figures the runs showed, and what each saves as (server/figures.ts). */
  readonly figures: Figures;

  /** Whether the session starts as soon as the workspace opens, and again after Restart (#43): the julix command's;
   *  a test's starts with its first run. */
  private eager: boolean;
  /** A shared hub's session, for guests with the host's permission to run code: it adds no package of its own, to the
   *  computer or to the hub's project (it installs what the hub's Manifest records), decides nothing for the host (its
   *  starts are not remembered), runs only in a container, and there can't write the hub's own folder. */
  private readonly guest: boolean;

  constructor(
    folder: Folder,
    control: Control,
    emit: (e: ServerEvent) => void,
    /** `guest`: a share's session. `kept`: where its figures and run records go, instead of the folder's own data. */
    opts: { eager?: boolean; guest?: boolean; kept?: string } = {},
  ) {
    this.eager = opts.eager ?? false;
    this.guest = opts.guest ?? false;
    this.folder = folder;
    this.control = control;
    this.emit = emit;
    const drawer = {
      up: () => !!this.session,
      draw: (seq: number, id: string, format: "svg" | "png") => this.drawKept(seq, id, format),
    };
    this.figures = new Figures(path.join(opts.kept ?? folder.data, "figures"), drawer, opts.kept ?? folder.dataRoot);
    control.onEvent = (e) => {
      this.emit({ type: "runtime", event: e });
      if (/^(packages\.changed|list\.changed)$/.test(String(e.event))) this.could.clear();
      const news = packageNews(e, PACKAGE_KINDS); // a package of a kind Julix uses, installed or removed anywhere
      if (news) this.emit({ ...news, ...newsNote(news) });
      if (e.event === "runtime.exited" || e.event === "runtime.failed")
        this.starting.get(String(e.lease))?.(
          new Error(say("julix.msg.julia-stopped-starting", { why: e.error ? `: ${e.error}` : "" }).title),
        );
      if ((e.event === "runtime.exited" || e.event === "runtime.failed") && this.session)
        this.session.then(
          (s) => {
            if (s.lease.id === e.lease || s.lease.id === e.id) this.drop();
          },
          () => {},
        );
    };
    control.onClose = () => this.drop();
  }

  /** A person asked for the start that runs or is about to: what it loads may load by itself next time (autostart.ts). */
  private asked = false;
  /** Julia waits for a person's first run; `changed`: the package files that differ from the last start one asked for. */
  waits?: Waits;
  /** The step the start is on, while it is starting: a page that connects now is told it. */
  step?: string;
  /** Whether that step is JulixPlot's install, done once: the toast says so. */
  once?: true;
  /** Counts the starts and drops: a start that was dropped says no more steps. */
  private starts = 0;

  private set(state: JuliaSession["state"]) {
    this.state = state;
    if (state !== "running") this.runtimeInfo = undefined;
    this.step = this.once = undefined;
    this.emit({
      type: "session",
      state,
      ...(this.error ? { error: this.error } : {}),
      ...(this.log ? { log: this.log } : {}),
      ...(this.waits ? { waits: this.waits } : {}),
    });
  }

  /** The session's lease. A guest's is in the container `engine` and can't write the hub's own folder: `.paperboat`
   *  read-only where the container can keep it so, as for Malachite's cells, and the whole hub read-only where it
   *  can't. */
  private async acquire(engine?: string) {
    const asked = sessionLease(this.folder);
    if (!engine) return this.control.call<Lease>("acquire", asked);
    const lease = await this.control.call<Lease>("acquire", {
      ...asked,
      backend: engine,
      readonly_paths: [".paperboat"],
    });
    if (lease.state === "failed" || lease.readonly_paths?.includes(".paperboat")) return lease;
    await this.control.call("release", { lease: lease.id, stop: true }).catch(() => {});
    return this.control.call<Lease>("acquire", {
      ...sessionLease({ root: this.folder.root, readOnly: true }),
      backend: engine,
    });
  }

  private open(): Promise<Session> {
    this.session ??= (async () => {
      this.error = this.log = this.waits = undefined;
      const mine = ++this.starts;
      this.set("starting");
      // subscribed before anything that can start a Mac's Podman machine (`paperboat package install`): paperboatd says
      // engine.starting once, to who listens. If it can't be reached, the start goes on, and fails where it did
      await this.control.connect().catch(() => {});
      // a share's Julia, its package installs too, runs in a container; the host's own window where paperboatd says
      const engine = this.guest ? await sharedEngine(this.control) : undefined;
      // the folder's packages before the first session (server/packages.ts): what the Manifest records and the deps
      // volume lacks is instantiated (an example's too: into the deps volume, the project read-only)
      // JulixPlot and JulixBase come from their packages, for the user and every folder (paperboat#260; app.toml pins
      // them); a project gets JulixPlot itself only with a JulixPlot checkout to develop (JULIXPLOT=<path>; never an
      // example's: it runs as it is, with the packages it lists)
      const root = this.folder.root,
        step = (detail: string, once?: true) => {
          if (mine === this.starts) {
            this.step = detail;
            this.once = once;
          }
          this.emit({ type: "session", state: "starting", detail, ...(once ? { once } : {}) });
        };
      const needs = !this.guest && !this.folder.readOnly && !hasJulixPlot(root);
      const checkout = needs ? process.env.JULIXPLOT : undefined;
      if (needs && !checkout && !(await userHasJulixPlot())) {
        step("Installing JulixPlot", true);
        await installJulixPlotPackage();
      }
      const lacks =
        !this.guest && !this.folder.readOnly && !lists(root, "JulixBase")
          ? await julixBaseFirst(() => step("Installing JulixBase", true))
          : null;
      // nobody asked for this start, or it is no longer the folder's: right before anything of the folder loads (an
      // install, a warm-up) it is looked at once more, and if it may no longer start by itself nothing of it loads
      const still = async (up?: { lease: Lease; rt: Runtime }) => {
        if (this.asked && mine === this.starts) return;
        const may = startsByItself(root);
        if (may.ok) return;
        if (mine === this.starts) {
          this.session = undefined; // a run from here on starts afresh, as a person's
          this.waits = { changed: may.changed };
          this.set("stopped");
        }
        if (up) {
          up.rt.onClose = () => {};
          up.rt.close();
          await this.control.call("release", { lease: up.lease.id }).catch(() => {});
        }
        throw new Overtaken();
      };
      // whether the depots were taken as holding the Manifest's packages (nothing installed): a warm-up whose
      // JulixPlot doesn't load then instantiates and starts again, once
      let trusted = false;
      if (checkout) {
        step("Adding JulixPlot");
        await still();
        await developJulixPlot(this.control, this.folder, checkout, step);
      } else {
        const { own, shared } = await depsVolumes(this.control, root);
        const lacking = missing(root, own, shared);
        if (lacking.length) {
          step(`Installing ${lacking.length === 1 ? lacking[0] : `${lacking.length} packages`} from the Manifest`);
          await still();
          // a Manifest that doesn't parse (a merge's conflict markers) can't be installed from: Julia starts anyway, and
          // the run's `include` says where the file is wrong, in one line, as before 0.4.2 (QA 0.4.2, F9)
          await instantiate(this.control, this.folder, step, engine).catch((e) => {
            if (!/Could not parse manifest/.test(String((e as Error)?.message))) throw e;
          });
        } else trusted = fs.existsSync(path.join(root, "Manifest.toml"));
      }
      // what a person asked Julia to load, its packages now in place, before any of it loads. A guest's start is not
      // the host's to remember
      if (this.asked && !this.guest) rememberStart(root);
      // ponytail: one retry; a Julia that ends while starting (seen once, exit 0, no output) usually starts the second time
      const start = async (): Promise<{ lease: Lease; rt: Runtime }> => {
        // an example's project is read-only (paperboat#85): paperboatd keeps the runtime from writing into it on every
        // backend (:ro in a container, Landlock natively), so a write by absolute path fails too; an older paperboatd
        // ignores it, and the scratch copy (enter) still keeps relative writes out of the example
        const lease = await this.acquire(engine);
        if (lease.state === "failed")
          throw new Error(say("julix.msg.julia-failed", { error: lease.error ?? "Julia failed to start" }).title);
        const ended = new Promise<never>((_, reject) => this.starting.set(lease.id, reject));
        try {
          return {
            lease,
            rt: await Promise.race([Runtime.connect(path.join(lease.ipc, "runtime.sock"), 120_000), ended]),
          };
        } catch (e) {
          this.control.call("release", { lease: lease.id }).catch(() => {});
          throw e;
        } finally {
          this.starting.delete(lease.id);
        }
      };
      let { lease, rt } = await start().catch(() => start());
      rt.onClose = () => this.drop();
      // warmed before it is ready: runs sent meanwhile wait for it (a warm-up that fails is only slower); loading
      // JulixPlot (when the project has it) is what precompiles, the first time: the run notch says so
      step("Precompiling");
      const warm = () =>
        rt.request("eval", { code: WARMUP, cell: "julix: warm-up" }).then(
          () => true,
          (e) => !String((e as Error)?.message).includes("JULIX-LOAD-FAILED"), // only a load that failed counts
        );
      await still({ lease, rt });
      if (!(await warm()) && trusted) {
        rt.onClose = () => {};
        rt.close();
        await this.control.call("release", { lease: lease.id }).catch(() => {});
        step("Reinstalling the Manifest's packages");
        await still();
        // a reinstall that fails starts Julia anyway, as one never tried would: the run then says what doesn't load
        await instantiate(this.control, this.folder, step, engine).catch(() => {});
        ({ lease, rt } = await start().catch(() => start()));
        rt.onClose = () => this.drop();
        step("Precompiling");
        await still({ lease, rt });
        await warm();
      }
      this.figures.forget();
      await rt.request("eval", { code: KEEP, cell: "julix: figures kept" }).catch(() => {}); // after the warm-up's figures
      await rt.request("variables").catch(() => {});
      this.error = undefined;
      this.runtimeInfo = { version: rt.hello?.runtime.version, backend: lease.backend };
      this.set("running");
      // said once the session is up, when the page hears it
      if (lacks) this.emit({ type: "missing", name: lacks });
      return { lease, rt };
    })();
    // a session that didn't start says why, once: Retry (POST /api/session/start) or the next run tries again
    this.session.catch((e) => {
      if (e instanceof Overtaken) return; // it said so itself
      this.session = undefined;
      this.error = String((e as Error)?.message ?? e);
      this.log = e instanceof PackageError ? e.log : undefined;
      this.set("stopped");
    });
    return this.session;
  }

  /** Starts the session in the background, warmed up, so it is ready by the time the user runs something
   *  (#43): when the workspace opens, on Retry, and after Restart. Nothing when one runs or is starting. `asked`: a
   *  person asked for this start; without it Julia starts only when the folder may by itself, else it waits. */
  start(asked = false) {
    if (asked) this.asked = true;
    else if (!this.session) {
      const may = startsByItself(this.folder.root);
      if (!may.ok) {
        this.waits = { changed: may.changed };
        this.set("stopped");
        return {};
      }
    }
    this.open().catch(() => {});
    return {};
  }

  private generation = 0;
  private drop() {
    this.could.clear();
    this.generation++;
    const p = this.session;
    this.session = undefined;
    this.starts++;
    this.figures.forget();
    this.variables = [];
    this.runs = [];
    this.paused = undefined;
    this.error = this.log = this.waits = undefined;
    this.asked = false;
    p?.then(
      (s) => {
        s.rt.close();
        this.control.call("release", { lease: s.lease.id }).catch(() => {});
      },
      () => {},
    );
    this.set("stopped");
    this.emit({ type: "variables", variables: [] });
  }

  /** Runs `code` from `source` (a workspace path, or "console") at `line`; runs go one after another. */
  run(
    kind: Kind,
    source: string,
    code: string,
    line = 1,
    debug?: { breakpoints: Breakpoint[] },
    permit?: Permit,
    by?: Pick<Run, "by" | "actor">,
    named?: () => Promise<string>,
  ): Run {
    const run: Run = {
      // Shared mounts and the desktop can plot in the same folder and second.
      id: permit ? `${runId()}-${crypto.randomUUID()}` : runId(),
      kind,
      source,
      line,
      code,
      state: "queued",
      outputs: [],
      ...(debug ? { debug: true } : {}),
      ...by,
    };
    this.runs = [...this.runs.slice(-299), run];
    const out = new RunOutput(run, this.emit, this.figures);
    out.send();
    const generation = this.generation;
    if (permit) this.permits.set(run, permit);
    const guard = () => {
      if (permit && (generation !== this.generation || !permit()))
        throw new Error("Run cancelled or permission withdrawn");
    };
    this.queue = this.queue.then(() => this.execute(run, out, guard, debug, named));
    return run;
  }

  /** A results file of the folder as a variable of the session, as if typed in the Console: under the name it was loaded
   *  by before, else one of its own that is free as its turn comes. */
  loadResults(file: string, permit?: Permit, by?: Pick<Run, "by" | "actor">): Run {
    const code = (from: string, name = "") =>
      `using JulixBase: load_results\n${name && `${name} = `}load_results(${jl(from)})`;
    return this.run("console", "console", code(file), 1, undefined, permit, by, async () => {
      const had = this.variables.find((v) => v.results === file)?.name;
      const NAMES = resultsNames(file).map(jl).join(", ");
      const told = await this.quietNow(julia("load-results", { NAMES, FILE: jl(file) }), "load results");
      const [name, from] = told.split("\t", 2);
      return from ? code(from, had ?? name) : code(file, had);
    });
  }

  /** A mesh file of the folder as its figure, by one line as if typed in the Console in its folder. A folder whose own
   *  JulixPlot is too old to read one is told that instead of the line's error. */
  drawMesh(file: string, permit?: Permit, by?: Pick<Run, "by" | "actor">): Run {
    const line = meshLine(file);
    return this.run("console", file, line, 1, undefined, permit, by, async () => {
      const old = await this.quietNow(julia("plot-version", { NEEDS: MESH_NEEDS }), "JulixPlot's version");
      if (old) throw new Error(say("julix.msg.mesh-old-julixplot", { version: old, needs: MESH_NEEDS }).title);
      return line;
    });
  }

  /** A run, its turn come: in the session (started first if need be), in its file's folder, its parts one after
   *  another; then its variables, and the run as it ended. `named`: its code, when only the session can say it, asked
   *  in the folder it runs in. */
  private async execute(run: Run, out: RunOutput, guard: Guard, debug?: Debugging, named?: () => Promise<string>) {
    let state: "done" | "failed";
    let t0 = Date.now();
    try {
      guard();
      this.asked = true; // a run is a person's: it starts Julia whatever the folder holds
      const s = await this.open(); // while Julia starts the run stays queued: the page says it waits for Julia
      guard();
      run.state = "running";
      run.started = new Date().toISOString();
      this.running = run;
      this.debugging = debug;
      out.send();
      t0 = Date.now();
      await this.enterFolder(s, run);
      run.runtime = {
        name: s.rt.hello?.runtime.name ?? "",
        version: s.rt.hello?.runtime.version ?? "",
        backend: s.lease.backend,
      };
      if (named) {
        run.code = await named();
        this.emit({ type: "run", run });
      }
      const result = await this.evalParts(s, run, out, guard, debug);
      if (result?.data?.[FIGURE]) {
        // a run's last value: kept from `ans` (the keep prints its count, `ans` stays)
        let seq = "";
        await s.rt
          .request("eval", { code: "print(Main.JulixKeep.keep(ans)); nothing", cell: "julix: figure kept" }, (n) => {
            if (n.type === "stream") seq += n.text;
          })
          .catch(() => {});
        if (Number(seq) > 0) this.figures.shown = Number(seq);
        out.figure(result.data, Number(seq) > 0 ? Number(seq) : -1);
      } else if (result?.data && !out.figure(result.data)) run.outputs.push({ type: "result", data: result.data });
      if (result?.stopped) run.outputs.push({ type: "stream", name: "stdout", text: "debugging stopped\n" });
      state = "done";
    } catch (e) {
      run.outputs.push({
        type: "error",
        error:
          e instanceof RuntimeError
            ? withComes(e.error)
            : { type: "julix", message: String((e as Error).message ?? e) },
      });
      state = "failed";
    }
    run.ms = Date.now() - t0;
    if (debug) {
      this.paused = this.debugging = undefined;
      this.emit({ type: "debug", paused: null, run: run.id, ended: true });
    }
    await this.refreshVariables(); // before "done", so a finished run never shows the variables before it
    run.state = state;
    try {
      if (out.figures) this.figures.record(run);
    } catch (e) {
      out.notKept("the run's figures' record", e); // never a rejection: the runs after this one wait on it
    }
    if (this.running === run) this.running = undefined;
    out.send();
  }

  /** The session in the run's folder (`enter`); its cell is the file's path there. A file run whole starts there
   *  each time; a cell, a line or the console's next line goes on where the code before it left the session. */
  private async enterFolder(s: Session, { source, kind }: Run) {
    if (s.source === source && kind !== "file") return;
    let cell = "";
    await s.rt.request(
      "eval",
      { code: enter(source, this.folder.readOnly), cell: "julix: the script's folder" },
      (n) => {
        if (n.type === "stream") cell += n.text;
      },
    );
    s.source = source;
    s.cell = cell || source;
  }

  /** A run's code in parts at its clear() and clc() (splitAt), each at its own lines: after `clear()` the session
   *  starts afresh; after `clc()` the console is cleared. The last part's value, or where a debug run was stopped. */
  private async evalParts(s: Session, run: Run, out: RunOutput, guard: Guard, debug?: Debugging) {
    let result: EvalResult | undefined;
    for (const part of splitAt(run.code)) {
      // it runs: a part after its clear() or clc() is the same run
      guard();
      if (debug?.stopped) return { data: null, stopped: true }; // Stop between two parts
      const line = run.line + part.line - 1;
      if (part.code.trim()) {
        const first = firstLine(part.code);
        result = await this.evalPart(s, run, out, atLine(part.code, line), debug, first && line + first - 1);
      }
      if (result?.stopped) return result;
      if (part.then) result = undefined; // its value is the last statement's: clear() and clc() have none
      if (part.then === "clear") {
        guard();
        await s.rt.request("reset"); // a fresh namespace: no variables
        s.source = undefined;
        await this.enterFolder(s, run);
        await this.refreshVariables();
      } else if (part.then === "clc") {
        out.clc();
        this.runs = [run];
        this.emit({ type: "clc", run: run.id });
      }
    }
    return result;
  }

  /** One part of a run: what it prints and shows goes to `out`; a debug run's stops go to the page as `debug`. */
  private evalPart(s: Session, run: Run, out: RunOutput, code: string, debug?: Debugging, first = 0) {
    // a step or Pause the part before ended without reaching: a breakpoint on this part's first statement, gone again
    // with the first stop
    const next = debug?.next;
    let added = next !== undefined && first > 0;
    const stops = added ? [{ line: first, enabled: true, condition: "" }] : [];
    return s.rt.request<EvalResult>(
      "eval",
      { code, cell: s.cell, ...(debug ? { debug: true, breakpoints: [...stops, ...debug.breakpoints] } : {}) },
      (note) => {
        if (note.type === "debug") {
          if (note.event === "stopped" && debug) {
            if (added)
              s.rt
                .request("debug", { command: "breakpoints", file: s.cell, breakpoints: debug.breakpoints })
                .catch(() => {});
            added = false;
            debug.next = undefined;
          }
          this.paused =
            note.event === "stopped"
              ? {
                  run: run.id,
                  source: run.source,
                  reason: next && note.line === first ? next : String(note.reason),
                  line: Number(note.line),
                  frames: note.frames as Paused["frames"],
                  locals: note.locals as Variable[],
                }
              : undefined;
          this.emit({ type: "debug", paused: this.paused ?? null, run: run.id });
          return;
        }
        if (note.type === "stream") out.put({ type: "stream", name: note.name, text: note.text });
        else if (note.type === "display" && !out.figure(note.data)) out.put({ type: "result", data: note.data });
      },
    );
  }

  /** Steers the debug run at once (never queued behind it): continue, over, into, out, pause, stop,
   *  breakpoints (a file's, while it runs), locals (of a frame), eval (in a frame). */
  async debug(command: string, args: Record<string, unknown> = {}) {
    if (!this.session) return { running: false };
    const s = await this.session;
    const d = this.debugging;
    if (d) {
      const depth = this.paused?.frames.length ?? 0; // a step counts only while the run waits
      if (command === "breakpoints" && args.file === this.running?.source)
        d.breakpoints = args.breakpoints as Breakpoint[];
      else if (command === "stop") d.stopped = true;
      else if (command === "pause") d.next = "pause";
      else if (command === "continue") d.next = undefined;
      else if (depth && (command === "into" || command === "over" || command === "out"))
        d.next = command === "out" && depth === 1 ? undefined : "step"; // out of the script itself runs to its end
    }
    // a file's breakpoints go by its cell (its absolute path), as the debug run set them
    if (command === "breakpoints" && args.file === s.source) args = { ...args, file: s.cell };
    return s.rt.request("debug", { command, ...args });
  }

  /** The session's variables, asked after every run (and sent to the page). */
  async refreshVariables() {
    const s = await this.session?.catch(() => undefined);
    if (!s) return;
    try {
      this.variables = await s.rt.request<Variable[]>("variables");
    } catch {
      return;
    }
    const series = this.variables.filter((v) => /^(JulixBase\.)?(Series|FlowRun|Results)\b/.test(v.type));
    if (series.length) {
      const code = julia("series-info", { VARIABLES: series.map((v) => ref(v.name)).join(",") });
      let text = "";
      try {
        await s.rt.request("eval", { code, cell: "julix: series" }, (n) => {
          if (n.type === "stream" && n.name === "stdout") text += n.text;
        });
        for (const line of text.trim().split("\n")) {
          const [i, json] = line.split("\t");
          const v = series[Number(i) - 1];
          if (!v) continue;
          const row = JSON.parse(json);
          if (row.recorded) v.recorded = row.recorded;
          else if (row.results) v.results = row.results;
          else v.series = row;
        }
      } catch {
        /* Older packages still have their summary. */
      }
    }
    this.variables.sort((a, b) => a.name.localeCompare(b.name));
    this.emit({ type: "variables", variables: this.variables });
  }

  /** The editor's and the console's questions to the session (`lint`, `complete`), passed as they are: the
   *  kit's languages speak paperboat-runtime/0 themselves. Null while no session runs: Julia is not started
   *  just to lint, so the editor colours the code and waits for the first run. */
  async ask(op: "lint" | "complete", args: Record<string, unknown>): Promise<unknown> {
    const s = await this.session?.catch(() => undefined);
    return s ? s.rt.request(op, args) : null;
  }

  /** Julix's own question to the session: what `code` prints. Queued with runs; the code ends with `;` and
   *  prints rather than returns, so the user's `ans` stays theirs, and nothing reaches the console.
   *  `start`: start Julia for it (Help does; the Workspace plot only reads a session that is up). */
  private quiet(code: string, label: string, start = false): Promise<string> {
    return this.queued(() => this.quietNow(code, label, start));
  }

  private queued<T>(job: () => Promise<T>) {
    const out = this.queue.then(job);
    this.queue = out.catch(() => {});
    return out;
  }

  private async quietNow(code: string, label: string, start = false, guard?: () => void) {
    // Help starts Julia where it may by itself; elsewhere it waits for a run, as opening does
    const may = start && (this.session || startsByItself(this.folder.root).ok);
    const s = may ? await this.open() : await this.session?.catch(() => undefined);
    if (!s) return "";
    guard?.();
    let text = "";
    await s.rt.request("eval", { code, cell: `julix: ${label}` }, (n) => {
      if (n.type === "stream") text += n.text;
    });
    return text;
  }

  /** A variable's change, in its turn of the queue. `permit`: a shared hub's, asked again then, as for a run. */
  private write(code: string, label: string, permit?: () => boolean) {
    return this.queued(() =>
      this.quietNow(code, label, false, () => {
        if (permit && !permit())
          throw new FolderError(say("julix.msg.bad-request", { why: "the permission to run code was withdrawn" }), 403);
      }),
    );
  }

  private known(name: string, recorded?: string) {
    const v = this.variables.find((v) => v.name === name);
    return recorded === undefined ? !!v : !!v?.recorded?.some((r) => r.name === recorded);
  } // only a name the session listed

  /** A variable's numbers (the Workspace panel, a Board's card, the variable editor): a real scalar, vector (up to
   *  100 000) or matrix (up to 400 × 400), or one of JulixBase's time series (16 channels, all for pin and export); null
   *  for anything else. `recorded`: one of the series a flow run `name` recorded. */
  async values(name: string, full = false, recorded?: string): Promise<Values | null> {
    if (!this.known(name, recorded)) return null;
    const variable = recorded === undefined ? ref(name) : `${ref(name)}[${jl(recorded)}]`;
    const text = await this.quiet(
      julia("values", { VARIABLE: variable, LIMIT: full ? "typemax(Int)" : SERIES_CHANNELS }),
      "workspace",
      false,
    ).catch(() => "");
    return parseValues(text);
  }

  async editSeries(name: string, patch: SeriesEdit, permit?: () => boolean) {
    if (!this.known(name)) throw new Error(`${name} isn't a variable of the session`);
    const result = await this.write(seriesCode(name, patch), "edit series", permit);
    if (result !== "ok") throw new Error("The series couldn't be updated");
    await this.refreshVariables();
  }

  /** The session's variables another app can take (Julix's shared variables, read by Simplicial): a real number, a
   *  Bool, a line of text, a real vector or matrix as its rows ("1 2; 3 4", a vector a column) up to LIVE_LIMIT
   *  values, a larger one with no value and a note. One quiet eval; nothing while no session runs. */
  async shared(): Promise<SharedVariable[]> {
    const names = this.variables
      .map((v) => v.name)
      .filter((n) => STATION_NAME.test(n) && !["t", "pi", "e"].includes(n));
    if (!names.length) return [];
    const text = await this.quiet(
      julia("shared", { NAMES: names.map((n) => `:${n}`).join(", "), LIVE_LIMIT }),
      "shared variables",
      false,
    ).catch(() => "");
    return parseShared(text);
  }

  /** The variable editor's change: the same name, the new numbers, its element type kept (Int8 stays Int8, Float32
   *  Float32; anything else Float64). */
  async setValues(name: string, value: Num | Num[] | Num[][], permit?: () => boolean): Promise<void> {
    if (!this.known(name)) throw new Error(`${name} isn't a variable of the session`);
    const code = valueCode(name, this.variables.find((v) => v.name === name)?.type ?? "", value);
    await this.write(code, "variable editor", permit);
    await this.refreshVariables();
  }

  /** Help (F1): names that match in the session and the modules it loaded, and a name's docstring as HTML. */
  async helpItems(query: string): Promise<{ id: string; title: string; kind: string; summary: string }[]> {
    const text = await this.quiet(julia("help-items", { QUERY: jl(query) }), "help", true);
    return text
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        const [m, t, kind] = l.split("\t");
        return { id: `${m}.${t}`, title: t, kind, summary: m };
      });
  }

  async helpPage(id: string): Promise<string> {
    const dot = id.lastIndexOf("."),
      mod = id.slice(0, dot),
      name = id.slice(dot + 1);
    return this.quiet(julia("help-page", { MODULE: jl(mod), NAME: jl(name) }), "help", true);
  }

  /** A figure the session keeps, drawn by JulixPlot as `format` (base64 on stdout), queued after what runs. */
  private drawKept(seq: number, id: string, format: "svg" | "png"): Promise<string> {
    const draw = this.queue.then(async () => {
      const s = await this.session;
      if (!s) throw new Error("the session is gone");
      let out = "";
      await s.rt.request(
        "eval",
        { code: `Main.JulixKeep.render(${seq}, ${jl(id)}, :${format})`, cell: "julix: save a figure" },
        (note) => {
          if (note.type === "stream" && note.name === "stdout") out += note.text;
        },
      );
      return out;
    });
    this.queue = draw.catch(() => {});
    return draw;
  }

  /** Which of `names` this session could load; null when there is none to ask now (stopped, starting or running code,
   *  which this never waits for): what is recorded says then (server/needs.ts). */
  async loadable(names: string[]): Promise<string[] | null> {
    // the answer changes as packages come and go: that is heard from here on, whether or not Julia runs (none is started)
    void this.control.follow();
    if (this.state !== "running" || this.busy()) return null;
    const code = julia("loadable", { NAMES: names.map(jl).join(", ") });
    const lines = (await this.quiet(code, "packages").catch(() => "")).split("\n");
    if (!lines.includes("JULIX-DONE")) return null;
    const found = lines.filter((l) => names.includes(l));
    for (const n of names)
      if (found.includes(n)) this.could.add(n);
      else this.could.delete(n);
    return found;
  }

  /** What this session has said it can load, for while it can't be asked (a script at work): a package it has from
   *  elsewhere than Paperboat and the folder doesn't turn into a missing one then. Forgotten as packages come and go. */
  readonly could = new Set<string>();

  /** The version of the Julia that runs, or would: Julia picks a manifest by it. Starts nothing. */
  async juliaVersion(): Promise<string | undefined> {
    if (this.runtimeInfo?.version) return this.runtimeInfo.version;
    await this.control.follow();
    if (!this.control.connected) return;
    return juliaState(this.control).then(
      (s) => s.julia?.version,
      () => undefined,
    );
  }

  /** A run is waiting or going. */
  busy() {
    return this.runs.some((r) => r.state === "queued" || r.state === "running");
  }

  /** Stops the running code: SIGINT through the daemon; a runtime that doesn't answer soon restarts. */
  async interrupt() {
    const run = this.running;
    if (!this.session || !run) return { interrupted: false };
    const s = await this.session;
    await this.control.call("interrupt", { lease: s.lease.id }).catch(() => s.rt.request("interrupt").catch(() => {}));
    setTimeout(() => {
      if (this.running === run) this.restart();
    }, INTERRUPT_GRACE_MS);
    return { interrupted: true };
  }

  /** Stops the run that goes, as Stop does, once who started it may not have it any more: they signed out, the host
   *  took them out, or their right to run code ended. Theirs that wait drop as their turns come. A window that is only
   *  closed or has lost its line leaves its run going. */
  async withdraw() {
    const run = this.running,
      permit = run && this.permits.get(run);
    if (!run || !permit || permit()) return;
    this.permits.delete(run); // once: it is on its way out
    if (this.debugging) await this.debug("stop");
    // a debug run that waits at a line ends by that; one that computes hears it at its next line only
    if (!this.paused) await this.interrupt();
  }

  /** A fresh session: the variables are lost; an eager one starts again at once, else the next run starts it.
   *  `again: false` only ends this one (the workspace moved on). `asked`: a person pressed Restart. */
  restart(again = true, asked = false) {
    this.drop();
    if (again && this.eager) this.start(asked);
    return {};
  }

  close() {
    this.drop();
    this.control.close();
  }

  /** The runtimes key's peek: this workspace's session with its stats. */
  async peek() {
    const leases = await this.control.call<Lease[]>("ps");
    const mine = leases.filter((l) => l.owner === OWNER(this.folder));
    const sessions = await Promise.all(
      mine.map(async (l) => ({
        ...l,
        stats: await this.control.call("stats", { lease: l.id }).then(
          (r: { stats: unknown }) => r.stats,
          () => null,
        ),
        running: this.running
          ? {
              source: this.running.source,
              kind: this.running.kind,
              line: this.running.line,
              since: this.running.started,
            }
          : null,
      })),
    );
    return { sessions, ...(await juliaState(this.control)) };
  }
}

/** What `shared`'s eval printed: a line per variable, `name<TAB>kind<TAB>value`. */
export function parseShared(text: string): SharedVariable[] {
  const out: SharedVariable[] = [];
  for (const line of text.split("\n")) {
    const [name, kind, value = "", count] = line.split("\t");
    if (!name || !kind) continue;
    if (kind === "b") out.push({ name, type: "boolean", value: value === "true" });
    else if (kind === "n") out.push({ name, type: "number", value: Number(value) });
    else if (kind === "t") out.push({ name, type: "text", value });
    else if (kind === "m") out.push({ name, type: "matrix", value });
    else if (kind === "big")
      out.push({
        name,
        type: "matrix",
        note: `${value}: too large to share live (${count} values, limit ${LIVE_LIMIT}); share a slice such as ${name}[1:10, 1:10]`,
      });
  }
  return out;
}
