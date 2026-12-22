// The runtimes key (REBRAND "Runtimes key": one key, never a row of pills): the kit's RuntimesKey with the
// folder's Julia session as its row (the kit's sessionRuntime). Julix asks paperboatd while the peek is open, on
// opening and on every change (the kit's useRuntimesPeek).
// (The Panels key beside it is @paperboatlab/ui's PanelsKey.)
import { RuntimesKey, sessionRuntime, useRuntimesPeek, type Runtime } from "@paperboatlab/ui";
import { baseName } from "@paperboatlab/ui/workspace";
import { api } from "./api.ts";
import { usePage } from "./state/page.tsx";
import { say } from "../shared/messages.ts";

import { PACKAGES } from "./commands.ts";
import { sourceName } from "./board/model.ts";
export { PACKAGES };

/** A shared hub's page: why this person may not run code, and the session's keys where they may. */
export type SharedKeys = { blocked?: string; interrupt: () => void; restart: () => void };

export function JuliaRuntimes({
  shared,
  ...host
}: {
  shared?: SharedKeys;
  running: boolean;
  starting: boolean;
  version: number;
}) {
  return shared ? <SharedRuntime {...shared} /> : <HostRuntimes {...host} />;
}

// The hub's one session in a shared hub, as the page hears it: paperboatd and its other sessions are the host's.
function SharedRuntime({ blocked, interrupt, restart }: SharedKeys) {
  const { runs, state, detail, error } = usePage().state.session;
  if (blocked) return <RuntimesKey scope="this hub" runtimes={[]} footer={() => <span>{blocked}</span>} />;
  const julia = runs.findLast((r) => r.runtime)?.runtime;
  const going = runs.find((r) => r.state === "running");
  const off = state === "stopped";
  const row: Runtime = {
    id: "jl",
    name: julia ? `Julia ${julia.version}` : "Julia",
    lang: "julia",
    state: state === "starting" ? "starting" : going ? "busy" : !off ? "idle" : error ? "failed" : "off",
    via: julia?.backend,
    now: going ? (going.kind === "console" ? "a Console line" : baseName(going.source)) : detail,
    note: off && error ? "Julia could not start. Start it again to retry." : undefined,
    onInterrupt: going ? interrupt : undefined,
    onRestart: off ? undefined : restart,
    onStart: off ? () => void api.startSession().catch(() => {}) : undefined,
  };
  return (
    <RuntimesKey
      scope="this hub"
      runtimes={[row]}
      live={state === "starting" || !!going}
      footer={() => <span>The hub's Julia session, shared with everyone who may run code.</span>}
    />
  );
}

function HostRuntimes({ running, starting, version }: { running: boolean; starting: boolean; version: number }) {
  const { peek, error, act, onOpenChange } = useRuntimesPeek(api.runtimes, version);
  const s = peek?.sessions[0],
    name = `Julia ${peek?.julia?.version ?? ""}`.trim();
  const rows: Runtime[] | undefined = !peek
    ? undefined
    : !peek.julia && !s
      ? []
      : [
          s
            ? sessionRuntime(s, {
                id: "jl",
                name,
                lang: "julia",
                busy: !!s.running,
                now: s.running
                  ? `${sourceName(s.running.source)}${s.running.kind === "console" ? "" : `, line ${s.running.line}`}`
                  : undefined,
                onInterrupt: () => act(api.interrupt),
                onRestart: () => act(api.restart),
              })
            : { id: "jl", name, lang: "julia", state: "off" },
        ];
  return (
    <RuntimesKey
      scope="this folder"
      runtimes={rows}
      count={peek?.sessions.length}
      live={running || starting}
      error={
        error ||
        (peek && !peek.julia && !s
          ? say("julix.msg.no-julia-runtime").title
          : peek?.why && !s
            ? say("julix.msg.julia-cant-run", { why: peek.why }).title
            : undefined)
      }
      onOpenChange={onOpenChange}
      footer={() => <span>This folder is the Julia project. {PACKAGES}.</span>}
    />
  );
}
