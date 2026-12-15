// What the runtimes key says when Julia can't run now: paperboatd's own reason for the backends that could run it, a
// Mac's Podman machine not made or not started most of all (paperboat#1).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Control } from "../server/control.ts";
import { juliaState } from "../server/peek.ts";

const julia = (backends: Record<string, { usable: boolean; sessions?: boolean }>) => ({
  runtimes: [{ name: "julia", version: "1.11.9", modes: ["session", "station"], backends }],
});
const control = (list: unknown, backends: unknown): Control =>
  ({ call: async (op: string) => (op === "backends" ? backends : list) }) as unknown as Control;
const podman = (reason: string, available = false) => ({ name: "podman", available, installed: true, reason });

test("a Mac with no Podman machine yet: Julia is there, and why it can't run is paperboatd's words", async () => {
  const reason =
    "podman has no machine yet: run `paperboat runtime machine init` (it downloads 936 MB and takes 11 GB of disk)";
  const s = await juliaState(control(julia({ podman: { usable: true }, native: { usable: false } }), [podman(reason)]));
  assert.equal(s.julia?.version, "1.11.9");
  assert.equal(s.why, reason);
});

test("nothing to say when a backend that runs it is up, or when none could", async () => {
  assert.equal((await juliaState(control(julia({ podman: { usable: true } }), [podman("", true)]))).why, undefined);
  assert.equal((await juliaState(control(julia({ podman: { usable: false } }), [podman("x")]))).why, undefined);
  assert.equal((await juliaState(control({ runtimes: [] }, []))).julia, null);
});

test("only the backends that run its sessions count: a container that doesn't run them is no reason", async () => {
  const s = await juliaState(control(julia({ podman: { usable: true, sessions: false } }), [podman("not here")]));
  assert.equal(s.why, undefined);
});
