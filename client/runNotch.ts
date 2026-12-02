// The run notch's words and its key visual (RunNotch.tsx, on the kit's Notch and NotchKey, #95), from the session and
// its runs: no React and no kit at run time, so tested on its own. A Julia run has no known end: no ring that fills, no grabber.
import type { IconName } from "@paperboatlab/ui";
import type { Paused, Run } from "./api.ts";

export type Session = "stopped" | "starting" | "running";
/** The key visual at rest: a glyph, or the full ring while a run goes; its words; danger: it failed. */
export type Peek = { icon?: IconName; ring?: number; tone: "accent" | "danger"; text: string; unit?: string };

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
export const stopped = (r: Run) => /InterruptException/.test(`${errorOf(r)?.type ?? ""} ${errorOf(r)?.message ?? ""}`) ||
  (!!r.debug && r.outputs.some((o) => o.type === "stream" && o.text.endsWith("debugging stopped\n")));
/** The script's line its error came from: the innermost frame in that file. */
export function errorLine(r: Run): number | undefined {
  const tb = errorOf(r)?.traceback ?? "", file = (r.source.split("/").pop() ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = tb.match(new RegExp(`${file}:(\\d+)`));
  return m ? Number(m[1]) : undefined;
}
/** The error in a few words: "UndefVarError: `uu` not defined" (its type once, when the message starts with it already). */
export function errorText(r: Run) {
  const e = errorOf(r);
  if (!e) return "failed";
  return (e.type && !e.message.startsWith(e.type) ? `${e.type}: ${e.message}` : e.message).split("\n")[0];
}

/**
 * The session as the notch shows it at rest: paused in the debugger at its line; a run going, the full ring and its
 * time; Julia starting (precompiling once its detail says so); else the last run: ✓ its time, ■ where it was
 * stopped, ⚠ in red at its line; none yet, ▶ Run.
 */
export function peekOf({ session, detail, runs, paused, now }: { session: Session; detail?: string; runs: Run[]; paused: Paused | null; now: number }): Peek {
  if (paused) return { icon: "debug-pause", tone: "accent", text: "line", unit: String(paused.line) };
  const going = runs.find((r) => r.state === "running");
  if (going) { const [t, u] = seconds(now - Date.parse(going.started ?? "")); return { ring: 1, tone: "accent", text: t, unit: u }; }
  if (session === "starting") return { icon: "pulse", tone: "accent", text: /precompil/i.test(detail ?? "") ? "precompiling" : "starting" };
  const last = lastRun(runs);
  if (!last) return { icon: "play", tone: "accent", text: "Run" };
  const [t, u] = seconds(last.ms ?? 0);
  if (stopped(last)) return { icon: "debug-stop", tone: "accent", text: t, unit: u };
  if (last.state === "done") return { icon: "check", tone: "accent", text: t, unit: u };
  const line = errorLine(last);
  return { icon: "error", tone: "danger", text: line ? "line" : "failed", unit: line ? String(line) : undefined };
}
