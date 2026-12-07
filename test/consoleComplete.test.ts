// The console's Tab (client/Console.tsx): one match, or what every match starts with, goes in place of what it
// completes. A LaTeX name becomes its symbol though the symbol is shorter (julix#136: `\pi` Tab was left as it was).
import assert from "node:assert/strict";
import { test } from "node:test";
import { completed } from "../client/complete.ts";

test("\\pi Tab gives π, and \\alpha α: one match goes in, shorter or not", () => {
  assert.equal(completed("\\pi", 0, 3, ["π"]), "π");
  assert.equal(completed("x = \\alpha + 1", 4, 10, ["α"]), "x = α + 1");
});

test("several matches: what they all start with, only when it adds to what was typed", () => {
  assert.equal(completed("x_q", 0, 3, ["x_qa"]), "x_qa");
  assert.equal(completed("pri", 0, 3, ["print", "println", "printstyled"]), "print");
  assert.equal(completed("print", 0, 5, ["print", "println"]), null);
  assert.equal(completed("\\al", 0, 3, ["ℵ", "α"]), null);   // nothing in common: the list shows, the text stays
  assert.equal(completed("x", 0, 1, []), null);
});
