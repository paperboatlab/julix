import assert from "node:assert/strict";
import { test } from "node:test";
import { initialGuestPath } from "../client/guestInput.ts";

test("an address that names no file opens what was open last here, or nothing; a named one that isn't there says so", () => {
  const files = ["alpha.jl", "nested/beta.jl"];
  assert.deepEqual(initialGuestPath(files, "nested/beta.jl", "alpha.jl"), {
    path: "nested/beta.jl",
    unavailable: false,
  });
  assert.deepEqual(initialGuestPath(files, null), { path: null, unavailable: false });
  assert.deepEqual(initialGuestPath(files, null, "nested/beta.jl"), { path: "nested/beta.jl", unavailable: false });
  assert.deepEqual(initialGuestPath(files, null, "removed.jl"), { path: null, unavailable: false });
  assert.deepEqual(initialGuestPath(files, "excluded.jl"), { path: null, unavailable: true });
  assert.deepEqual(initialGuestPath(files, "missing.jl", "alpha.jl"), { path: null, unavailable: true });
  assert.deepEqual(initialGuestPath([], null, "alpha.jl"), { path: null, unavailable: false });
});
