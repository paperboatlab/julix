// Whether Julia can run now, for the runtimes key and Settings: the Julia runtime paperboatd lists with a session mode, and,
// when none of the backends that run it is up, why, in paperboatd's own words (a Mac's Podman machine not started or not
// made yet, Docker not running): Julix names what is missing instead of "no Julia runtime".
import type { Control } from "./control.ts";

type Listed = {
  name: string;
  version: string;
  modes: string[];
  backends?: Record<string, { usable?: boolean; sessions?: boolean }>;
};
type Backend = { name: string; available: boolean; reason?: string };

/** The Julia runtime with a session mode (or null), and `why` Julia can't run now when no backend that could is up. */
export async function juliaState(control: Control): Promise<{
  julia: { name: string; version: string; modes: string[] } | null;
  why?: string;
}> {
  const list = await control.call<{ runtimes: Listed[] }>("runtimes.list");
  const julia = list.runtimes.find((r) => r.name === "julia" && r.modes.includes("session")) ?? null;
  if (!julia) return { julia: null };
  const could = Object.entries(julia.backends ?? {})
    .filter(([, b]) => b.usable && b.sessions !== false)
    .map(([name]) => name);
  const backends = await control.call<Backend[]>("backends").catch(() => [] as Backend[]);
  const rows = backends.filter((b) => could.includes(b.name));
  if (!rows.length || rows.some((b) => b.available)) return { julia };
  const why = [...new Set(rows.map((b) => b.reason).filter((r): r is string => !!r))].join("; ");
  return { julia, ...(why ? { why } : {}) };
}
