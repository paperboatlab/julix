// The runtimes key (REBRAND "Runtimes key": one key, never a row of pills): the kit's RuntimesKey with the
// folder's Julia session as its row (the kit's sessionRuntime). Julix asks paperboatd while the peek is open, on
// opening and on every change (the kit's useRuntimesPeek).
// (The Panels key beside it is @paperboatlab/ui's PanelsKey.)
import { RuntimesKey, sessionRuntime, useRuntimesPeek, type Runtime } from "@paperboatlab/ui";
import { baseName } from "@paperboatlab/ui/workspace";
import { api } from "./api.ts";

/** Where the folder's Julia packages are managed: one package manager for Julia, the platform's (paperboat#50). */
export const PACKAGES = "Packages are managed in Paperboat Launcher › Runtimes › julia";


export function JuliaRuntimes({ running, starting, version }: { running: boolean; starting: boolean; version: number }) {
  const { peek, error, act, onOpenChange } = useRuntimesPeek(api.runtimes, version);
  const s = peek?.sessions[0], name = `Julia ${peek?.julia?.version ?? ""}`.trim();
  const rows: Runtime[] | undefined = !peek ? undefined : !peek.julia && !s ? [] : [s
    ? sessionRuntime(s, { id: "jl", name, lang: "julia", busy: !!s.running,
        now: s.running ? `${baseName(s.running.source)}${s.running.kind === "console" ? "" : `, line ${s.running.line}`}` : undefined,
        onInterrupt: () => act(api.interrupt), onRestart: () => act(api.restart) })
    : { id: "jl", name, lang: "julia", state: "off" }];
  return (
    <RuntimesKey scope="this folder" runtimes={rows} count={peek?.sessions.length} live={running || starting}
      error={error || (peek && !peek.julia && !s ? "paperboatd has no Julia runtime with a session mode." : undefined)}
      onOpenChange={onOpenChange}
      footer={() => <span>This folder is the Julia project. {PACKAGES}.</span>} />
  );
}
