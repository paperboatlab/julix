import assert from "node:assert/strict";
import { test } from "node:test";
import type { Paused, Run } from "../client/api.ts";
import { errorLine, errorText, peekOf, seconds } from "../client/notchState.ts";

const run = (r: Partial<Run>): Run => ({
  id: "r1",
  kind: "file",
  source: "sub/fit.jl",
  line: 1,
  code: "",
  state: "done",
  outputs: [],
  ...r,
});
const T0 = Date.parse("2026-12-02T10:00:00Z");

test("the run notch at rest: the session's state as its key visual (#95)", () => {
  const at = (o: Partial<Parameters<typeof peekOf>[0]>) =>
    peekOf({ session: "running", runs: [], paused: null, now: T0, ...o });
  assert.deepEqual(at({}), { icon: "play", tone: "accent", text: "Run" });
  // a run going: the full ring (a Julia run has no known end) and its time
  assert.deepEqual(at({ runs: [run({ state: "running", started: new Date(T0 - 3400).toISOString() })] }), {
    ring: 1,
    tone: "accent",
    text: "3.4",
    unit: "s",
  });
  assert.deepEqual(at({ session: "starting", detail: "Precompiling" }), {
    icon: "pulse",
    tone: "accent",
    text: "precompiling",
  });
  assert.deepEqual(at({ session: "starting", detail: "Installing Cairo from the Manifest" }), {
    icon: "pulse",
    tone: "accent",
    text: "starting",
  });
  // the last run: done, its time; interrupted, where it stopped; an error, in red at its script's line
  assert.deepEqual(at({ runs: [run({ ms: 420 })] }), { icon: "check", tone: "accent", text: "0.4", unit: "s" });
  const intr = run({
    state: "failed",
    ms: 3900,
    outputs: [{ type: "error", error: { type: "InterruptException", message: "" } }],
  });
  assert.deepEqual(at({ runs: [intr] }), { icon: "debug-stop", tone: "accent", text: "3.9", unit: "s" });
  const err = run({
    state: "failed",
    ms: 10,
    outputs: [
      {
        type: "error",
        error: {
          type: "UndefVarError",
          message: "`uu` not defined",
          traceback: " [1] f()\n   @ /p/sub/other.jl:3\n [2] top-level scope\n   @ /p/sub/fit.jl:18",
        },
      },
    ],
  });
  assert.deepEqual(at({ runs: [err] }), { icon: "error", tone: "danger", text: "line", unit: "18" });
  assert.deepEqual(
    at({ runs: [run({ state: "failed", outputs: [{ type: "error", error: { message: "the runtime ended" } }] })] }),
    { icon: "error", tone: "danger", text: "failed", unit: undefined },
  );
  // a debug run stopped (its Stop): ■ where it stopped, as an interrupt, not ✓
  assert.deepEqual(
    at({
      runs: [
        run({ ms: 32_100, debug: true, outputs: [{ type: "stream", name: "stdout", text: "debugging stopped\n" }] }),
      ],
    }),
    { icon: "debug-stop", tone: "accent", text: "32.1", unit: "s" },
  );
  // paused in the debugger, at its line, over everything else
  const paused: Paused = { run: "r2", source: "sub/fit.jl", reason: "breakpoint", line: 17, frames: [], locals: [] };
  assert.deepEqual(
    at({ paused, runs: [run({ state: "running", debug: true, started: new Date(T0).toISOString() })] }),
    { icon: "debug-pause", tone: "accent", text: "line", unit: "17" },
  );
});

test("times and lines as the notch says them", () => {
  assert.deepEqual(seconds(125_000), ["2 min 5", "s"]);
  assert.equal(
    errorLine(
      run({
        source: "a.b.jl",
        outputs: [{ type: "error", error: { message: "x", traceback: "@ /p/aXbXjl:4\n@ /p/a.b.jl:9" } }],
      }),
    ),
    9,
  );
});

test("an error's words say its type once", () => {
  const e = (type: string | undefined, message: string) =>
    errorText(run({ state: "failed", outputs: [{ type: "error", error: { type, message } }] }));
  assert.equal(
    e("UndefVarError", "UndefVarError: `uu` not defined in `Main`\nmore"),
    "UndefVarError: `uu` not defined in `Main`",
  );
  assert.equal(e("DomainError", "sqrt was called with -1"), "DomainError: sqrt was called with -1");
  assert.equal(e(undefined, "the runtime ended"), "the runtime ended");
});
