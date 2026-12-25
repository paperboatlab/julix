// client/scriptNames.ts: the packages a script's `using` and `import` name, from the kit's Julia grammar.
import assert from "node:assert/strict";
import { test } from "node:test";
import { packagesNamed } from "../client/scriptNames.ts";
import { bundled } from "./bundle.ts";

const { julia } = await bundled<{ julia: { parser: { parse(text: string): Parameters<typeof packagesNamed>[0] } } }>(
  "node_modules/@paperboatlab/ui/src/editor/lang/julia/grammar.ts",
);
const named = (text: string) => packagesNamed(julia.parser.parse(text), text);

test("using and import name their packages, however they are written", () => {
  assert.deepEqual(named("using A, B"), ["A", "B"]);
  assert.deepEqual(named("using A: x, B"), ["A"]); // B is a name of A's
  assert.deepEqual(named("using A:x, B\nimport C.D as E, F"), ["A", "C", "F"]);
  assert.deepEqual(named("import A.B: f, g\nimport C: +, ==\nusing D"), ["A", "C", "D"]);
  assert.deepEqual(named("using A,\n    B,\n\n    C # and no more\nD = 1"), ["A", "B", "C"]);
  assert.deepEqual(named("using A: x,\n  y\nusing B"), ["A", "B"]);
  assert.deepEqual(named("begin; using A; end\nif x\n  import B\nend\nmodule M\n  using C\nend"), ["A", "B", "C"]);
  assert.deepEqual(named("using A; using B, A"), ["A", "B"]);
  assert.deepEqual(named("using Test, L₁"), ["Test", "L₁"]); // which of them can be packages is the server's to say
});

test("a relative using, a comment, a string or a symbol names no package", () => {
  assert.deepEqual(named("using .Local, ..Up.Down, ...Far\nimport .Here: x"), []);
  assert.deepEqual(named("using .Local, A"), ["A"]);
  assert.deepEqual(named('# using A\n#= using B\nusing C =#\ns = "using D"\ndoc = """\nusing E\n"""'), []);
  assert.deepEqual(named("x = :using\ny = [:import, z]\nq = a.using\n@eval using $name"), []);
});
