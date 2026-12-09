// server/julia.ts: the Julia code in server/julia/*.jl, its comments dropped and its {{KEY}}s filled in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { julia } from "../server/julia.ts";

test("a .jl file's code comes without its leading comments, each {{KEY}} filled in once", () => {
  const code = julia("help-page", { MODULE: '"Base"', NAME: '"{{NAME}}"' });
  assert.doesNotMatch(code, /^#/);
  assert.match(code, /== "Base", mods\)/);
  assert.match(code, /Symbol\("\{\{NAME\}\}"\)/); // a value is not filled in again
  assert.match(julia("warmup"), /^let id = Base.identify_package\("JulixPlot"\)/);
});

test("a {{KEY}} with no value is an error, not Julia that fails later", () => {
  assert.throws(() => julia("values"), /values\.jl: no value for \{\{VARIABLE\}\}/);
});
