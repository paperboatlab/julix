import assert from "node:assert/strict";
import { test } from "node:test";
import { errorText } from "../client/errorText.ts";

test("the REPL names an error's kind once", () => {
  assert.equal(
    errorText({ type: "StationError", message: "StationError: pb_run_step: failed" }),
    "StationError: pb_run_step: failed",
  );
  assert.equal(errorText({ type: "DomainError", message: "sqrt of -1.0" }), "DomainError: sqrt of -1.0");
  assert.equal(errorText({ message: "the runtime ended" }), "the runtime ended");
});
