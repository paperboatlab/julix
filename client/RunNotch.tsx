// The run notch (#95): Julix's runner in the middle bay's bottom edge, on the kit's Notch and NotchKey as Simplicial's
// run player is. At rest the session as its key visual (notchState.ts `peekOf`). Open (hover, focus or its key, Kernel ›
// Run controls or Ctrl ., a script's run starting, a debug run pausing): Run, Run cell, Interrupt, Restart and the
// kernel's status, a dot and one word, the rest in its tooltip (notchState.ts `kernelOf`); a debug run's keys while one
// goes (Continue, Step over, in, out, Stop and the line it waits at; Pause while it runs on). Under the script it stands
// in the console's strip, between REPL and the expand key, which it keeps clear of.
import {
  DEBUG_KEYS,
  describe,
  Key,
  Notch,
  NotchChip,
  NotchError,
  NotchSep,
  NotchTime,
  useTicker,
  type NotchHandle,
} from "@paperboatlab/ui";
import { extOf } from "@paperboatlab/ui/files";
import { baseName } from "@paperboatlab/ui/workspace";
import type { ReactNode, Ref } from "react";
import type { DebugCommand, Paused, Run } from "./api.ts";
import type { Waits } from "../shared/types.ts";
import { HELP } from "./help.ts";
import {
  errorLine,
  errorText,
  kernelOf,
  lastRun,
  noRun,
  peekOf,
  seconds,
  stopped,
  type Session,
} from "./notchState.ts";

export type RunNotchProps = {
  guest?: import("./guest.tsx").Guest;
  session: Session;
  /** What a starting session is doing ("Precompiling JulixPlot", Pkg's latest line). */
  detail?: string;
  /** Julia waits for a first run here: said in the kernel's tooltip. */
  waits?: Waits;
  runs: Run[];
  paused: Paused | null;
  debugging: boolean;
  /** The open script, when it is one that runs. */
  script: string | null;
  /** The file in front, a script or not, and whether it is text: why Run is off says which. */
  front: string | null;
  notText: boolean;
  /** The runtime the session runs ("julia 1.11.9"). */
  runtime?: string;
  /** Why the last start failed, while the session stays stopped. */
  error?: string;
  onRun: () => void;
  onCell: () => void;
  onInterrupt: () => void;
  onRestart: () => void;
  onRuntimes: () => void;
  onDebug: (c: DebugCommand) => void;
  /** Shows a line of a script (where an error came from). */
  onLine: (path: string, line: number) => void;
  /** For Kernel › Run controls (Ctrl ., the page's registry): opens it with focus in, or closes it. */
  handle?: Ref<NotchHandle>;
  /** Held by the page, so one dock keeps its state across the views it is drawn in (julix#277). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** What a narrow room drops, in turn (the kit's Notch `drops`): the keys' words, the kernel's, then the line and its
 *  time, with the keys the kit's small ones, close together, so every key stays in view. */
const DROPS = ["words", "state", "tight"];
/** The ends of the console's strip (the kit's Panel `foot`): the dock stands between them, never on them. */
const ENDS = [".pb-foot-start", ".pb-foot-end"];

const Time = ({ ms }: { ms: number }) => {
  const [t, u] = seconds(ms);
  return (
    <>
      {t}
      <i> {u}</i>
    </>
  );
};

export function RunNotch(p: RunNotchProps) {
  const going = p.runs.find((r) => r.state === "running");
  const now = useTicker(!!going && !p.paused);
  const peek = peekOf({ session: p.session, detail: p.detail, runs: p.runs, paused: p.paused, now });
  const last = lastRun(p.runs);
  // it opens as a script's run starts and as a debug run stops at a line; a console line leaves it closed (it would
  // cover the line being typed)
  const lead = p.runs.findLast((r) => r.kind !== "console" && r.state !== "queued")?.id;
  const openOn = p.paused ? `${p.paused.run}:${p.paused.line}:${p.paused.frames.length}` : lead;
  const sep = <NotchSep />;
  const { word, lines } = kernelOf({
    session: p.session,
    detail: p.detail,
    error: p.error,
    waits: p.waits,
    runs: p.runs,
    runtime: p.runtime,
    guest: p.guest && { runs: !!p.guest.runtime.runs },
  });
  const dot = word === "Starting" || word === "Running" ? " busy" : word === "Idle" ? "" : " off";
  // the kernel's status only; its tooltip (the kit's, from the keyboard too) says the rest
  const kernel = (
    <NotchChip
      className="rn-rt"
      data-tip={lines.join("\n")}
      aria-label={`Julia: ${word}`}
      aria-description={lines.join(", ")}
      onClick={p.guest ? undefined : p.onRuntimes}
    >
      <span className={`rn-dot${dot}`} />
      <span className="rn-state">{word}</span>
    </NotchChip>
  );
  let keys: ReactNode;
  if (p.debugging) {
    const step = (
      label: string,
      icon: "debug-step-over" | "debug-step-into" | "debug-step-out",
      c: DebugCommand,
      k: string,
    ) => (
      <Key kind="quiet" round icon={icon} label={`${label} (${k})`} disabled={!p.paused} onClick={() => p.onDebug(c)} />
    );
    keys = (
      <>
        {p.paused ? (
          <Key
            kind="primary"
            icon="debug-continue"
            title={`Continue (${DEBUG_KEYS.continue})`}
            onClick={() => p.onDebug("continue")}
          >
            <span className="rn-word">Continue</span>
          </Key>
        ) : (
          <Key
            kind="primary"
            icon="debug-pause"
            title={`Pause (${DEBUG_KEYS.pause})`}
            onClick={() => p.onDebug("pause")}
          >
            <span className="rn-word">Pause</span>
          </Key>
        )}
        {step("Step over", "debug-step-over", "over", DEBUG_KEYS.over)}
        {step("Step in", "debug-step-into", "into", DEBUG_KEYS.into)}
        {step("Step out", "debug-step-out", "out", DEBUG_KEYS.out)}
        <Key
          kind="quiet"
          round
          icon="debug-stop"
          label={`Stop debugging (${DEBUG_KEYS.stop})`}
          onClick={() => p.onDebug("stop")}
        />
        <NotchSep className="rn-line" />
        {p.paused ? (
          <NotchTime className="rn-at rn-line">
            {baseName(p.paused.source)}:{p.paused.line}
            {p.paused.frames[0] && <i> · in {p.paused.frames[0].name}</i>}
          </NotchTime>
        ) : (
          <NotchTime className="rn-time rn-line">
            {going?.started ? <Time ms={now - Date.parse(going.started)} /> : "starting"}
          </NotchTime>
        )}
      </>
    );
  } else if (going && !p.guest) {
    keys = (
      <>
        <Key kind="primary" icon="debug-stop" title="Interrupt (Ctrl C in the console)" onClick={p.onInterrupt}>
          <span className="rn-word">Interrupt</span>
        </Key>
        <NotchTime className="rn-time">
          <Time ms={now - Date.parse(going.started ?? "")} />
        </NotchTime>
        {sep}
        <Key kind="quiet" round icon="debug-restart" label="Restart the Julia session" onClick={p.onRestart} />
        {sep}
        {kernel}
      </>
    );
  } else {
    const failed = last?.state === "failed" && !stopped(last),
      line = failed && !p.guest ? errorLine(last) : undefined;
    // why the Run keys are off, when they are: a guest's own reason, else what is in front
    const off = p.guest
      ? p.guest.ready
        ? undefined
        : p.guest.reason
      : p.script
        ? undefined
        : noRun(p.front, p.front !== null && extOf(p.front) === "jl", p.notText);
    keys = (
      <>
        <Key
          kind="primary"
          icon="play"
          disabled={!!off}
          title={
            off ??
            `Run ${p.script ? baseName(p.script) : "the script"} (F5)${p.session === "starting" ? ": it waits for Julia" : ""}`
          }
          onClick={p.onRun}
        >
          <span className="rn-word">Run</span>
        </Key>
        <Key
          kind="quiet"
          icon="play"
          disabled={!!off}
          title={off ?? `Run the selection, or the cell at the cursor (${describe("Ctrl Enter")})`}
          onClick={p.onCell}
        >
          <span className="rn-word">Run cell</span>
        </Key>
        {sep}
        {p.guest ? (
          <Key
            kind="quiet"
            round
            icon="debug-stop"
            disabled={!p.guest.interrupt}
            label="Cancel my run"
            onClick={p.guest.interrupt}
          />
        ) : (
          <Key kind="quiet" round icon="debug-pause" label="Interrupt (nothing is running)" disabled />
        )}
        {!p.guest && (
          <Key kind="quiet" round icon="debug-restart" label="Restart the Julia session" onClick={p.onRestart} />
        )}
        {sep}
        {kernel}
        {failed && (
          <NotchError
            className="rn-err"
            title={errorText(last)}
            disabled={!line}
            onClick={() => line && p.onLine(last.source, line)}
          >
            {line ? `line ${line}: ` : ""}
            {errorText(last)}
          </NotchError>
        )}
      </>
    );
  }
  return (
    <Notch
      help={HELP["run-notch"]}
      label="Run controls"
      shortcut={null}
      keys="Ctrl ."
      handle={p.handle}
      open={p.open}
      onOpenChange={p.onOpenChange}
      openOn={openOn}
      peek={p.guest && !p.guest.runtime.runs ? { text: "Edit only" } : peek}
      drops={DROPS}
      avoid={ENDS}
    >
      <span className="run-notch">{keys}</span>
    </Notch>
  );
}
