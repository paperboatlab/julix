// The run notch's words and its key visual (RunNotch.tsx, on the kit's Notch and NotchKey, #95), from the session and
// its runs, the kernel's word and tooltip and why Run is off among them: no React, and of the kit only the message
// catalogue's plain JavaScript, so tested on its own. A Julia run has no known end: no ring that fills, no grabber.
import type { NotchPeek } from "@paperboatlab/ui";
import { baseName } from "@paperboatlab/ui/workspace";
import { say } from "../shared/messages.ts";
import type { Paused, Run, SessionState, Waits } from "../shared/types.ts";
import { waitsShort } from "./waits.ts";

/** Whether Julia is up. */
export type Session = SessionState;

/** A time in seconds as the notch says it: "3.4 s", "2 min 5 s". */
export function seconds(ms: number): [string, string] {
  const s = Math.max(0, ms) / 1000;
  return s < 60 ? [s.toFixed(1), "s"] : [`${Math.floor(s / 60)} min ${Math.round(s % 60)}`, "s"];
}

/** The last run that ended (a console line's too). */
export const lastRun = (runs: Run[]) => runs.findLast((r) => r.state === "done" || r.state === "failed");

const errorOf = (r: Run) => r.outputs.find((o) => o.type === "error")?.error;
/** It was stopped: an interrupt (Interrupt, Ctrl C in the console), or a debug run's Stop (the server's last line), not
 *  an error of its own. */
export const stopped = (r: Run) =>
  /InterruptException/.test(`${errorOf(r)?.type ?? ""} ${errorOf(r)?.message ?? ""}`) ||
  (!!r.debug && r.outputs.some((o) => o.type === "stream" && o.text.endsWith("debugging stopped\n")));
/** The script's line its error came from: the innermost frame in that file. */
export function errorLine(r: Run): number | undefined {
  const tb = errorOf(r)?.traceback ?? "",
    file = (r.source.split("/").pop() ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = tb.match(new RegExp(`${file}:(\\d+)`));
  return m ? Number(m[1]) : undefined;
}
/** The error in a few words: "UndefVarError: `uu` not defined" (its type once, when the message starts with it already). */
export function errorText(r: Run) {
  const e = errorOf(r);
  if (!e) return "failed";
  return (e.type && !e.message.startsWith(e.type) ? `${e.type}: ${e.message}` : e.message).split("\n")[0];
}

/** Why the Run keys are off (not for a guest, who has reasons of their own): nothing in front, or a file that is no
 *  script, or one Julia can't read. `script`: the file in front ends in .jl. */
export function noRun(front: string | null, script: boolean, notText: boolean): string {
  if (!front) return "Open a .jl script to run it";
  if (script && notText) return `${baseName(front)} isn't UTF-8 text: it can't run`;
  return `${baseName(front)} isn't a Julia script: open a .jl script to run it`;
}

export type KernelWord = "Idle" | "Running" | "Starting" | "Stopped" | "Edit only";

/**
 * The kernel as the dock says it: one word, and its tooltip's lines, everything else there is to say (the version, what
 * it does or why it didn't start, the last run). `guest`: in a shared hub, whether this person may run Julia.
 */
export function kernelOf({
  session,
  detail,
  error,
  waits,
  runs,
  runtime,
  guest,
}: {
  session: Session;
  detail?: string;
  error?: string;
  /** Julia waits for a first run here (the package files that changed since the last one). */
  waits?: Waits;
  runs: Run[];
  /** "julia 1.11.9", once a run has said it. */
  runtime?: string;
  guest?: { runs: boolean };
}): { word: KernelWord; lines: string[] } {
  if (guest && !guest.runs)
    return {
      word: "Edit only",
      lines: [`Edit only. ${say("julix.msg.run-not-allowed").title}`],
    };
  const going = runs.find((r) => r.state === "running"),
    word = session === "starting" ? "Starting" : session === "stopped" ? "Stopped" : going ? "Running" : "Idle",
    last = going ? undefined : lastRun(runs);
  const state =
    session === "starting"
      ? (detail ?? "starting")
      : going
        ? going.kind === "console"
          ? "Running a REPL line"
          : `Running ${baseName(going.source)}`
        : error
          ? `Julia didn't start: ${error.split("\n")[0]}`
          : session === "stopped" && waits
            ? waits.changed.length
              ? waitsShort(waits)
              : `Julia ${waitsShort(waits)}`
            : session === "stopped" && !runs.length
              ? "Julia starts with the first run"
              : undefined;
  const [t, u] = seconds(last?.ms ?? 0);
  return {
    word,
    lines: [
      runtime ?? "Julia",
      ...(guest ? ["Shared Julia session"] : []),
      ...(state ? [state] : []),
      ...(last ? [`${stopped(last) ? "Stopped at" : "Last run"} ${t} ${u}`] : []),
      ...(guest ? [] : ["Manage runtimes…"]),
    ],
  };
}

/**
 * The session as the notch shows it at rest: paused in the debugger at its line; a run going, the full ring and its
 * time; Julia starting (precompiling once its detail says so); else the last run: ✓ its time, ■ where it was
 * stopped, ⚠ in red at its line; none yet, ▶ Run.
 */
export function peekOf({
  session,
  detail,
  runs,
  paused,
  now,
}: {
  session: Session;
  detail?: string;
  runs: Run[];
  paused: Paused | null;
  now: number;
}): NotchPeek {
  if (paused) return { icon: "debug-pause", tone: "accent", text: "line", unit: String(paused.line) };
  const going = runs.find((r) => r.state === "running");
  if (going) {
    const [t, u] = seconds(now - Date.parse(going.started ?? ""));
    return { ring: 1, tone: "accent", text: t, unit: u };
  }
  if (session === "starting")
    return { icon: "pulse", tone: "accent", text: /precompil/i.test(detail ?? "") ? "precompiling" : "starting" };
  const last = lastRun(runs);
  if (!last) return { icon: "play", tone: "accent", text: "Run" };
  const [t, u] = seconds(last.ms ?? 0);
  if (stopped(last)) return { icon: "debug-stop", tone: "accent", text: t, unit: u };
  if (last.state === "done") return { icon: "check", tone: "accent", text: t, unit: u };
  const line = errorLine(last);
  return { icon: "error", tone: "danger", text: line ? "line" : "failed", unit: line ? String(line) : undefined };
}
