// client/scriptNames.ts: the packages a script's `using` and `import` name, from the kit's Julia grammar.
import assert from "node:assert/strict";
import { test } from "node:test";
import { codeOf, importsIn, namesOf } from "../client/scriptNames.ts";
import { bundled } from "./bundle.ts";

const { julia } = await bundled<{ julia: { parser: Parameters<typeof importsIn>[1] } }>(
  "node_modules/@paperboatlab/ui/src/editor/lang/julia/grammar.ts",
);
const named = (text: string) => namesOf(importsIn(text, julia.parser));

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

test("a line inside a comment or a string that goes over lines is not read, nor after a quote in a string", () => {
  assert.deepEqual(named("#=\nusing A\n#= nested =#\nusing B\n=#\nusing C"), ["C"]);
  assert.deepEqual(named('doc = """\n    using A\n"""\nusing B'), ["B"]);
  assert.deepEqual(named('s = "\n$(f(")"))\nusing A\n"\nusing B'), ["B"]);
  assert.deepEqual(named("c = '\"'\nusing A\nd = raw\"$(\"\nusing B\ny = x'\nusing C"), ["A", "B", "C"]);
  assert.equal(codeOf('a = "using X" # using Y\nusing Z'), 'a = "       "          \nusing Z');
});

test("a script that activates an environment of its own names nothing here", () => {
  assert.deepEqual(named("using Pkg\nPkg.activate(@__DIR__)\nPkg.instantiate()\nusing A"), []);
  assert.deepEqual(named('import Pkg; Pkg.activate(".")\nusing A'), []);
  assert.deepEqual(named('# Pkg.activate(".")\nusing A'), ["A"]);
  // however far after the last using
  assert.deepEqual(named(`using Pkg\nusing A\n${"x = 1\n".repeat(80)}Pkg.activate("x")\n`), []);
});

test("each statement says the lines it stands on", () => {
  assert.deepEqual(
    importsIn("x = 1\nusing A,\n  B\n\nimport C", julia.parser).map((i) => [i.from, i.to, i.names]),
    [
      [2, 3, ["A", "B"]],
      [5, 5, ["C"]],
    ],
  );
});

test("a long script costs what its using lines cost, not its length", () => {
  const long = Array.from({ length: 20_000 }, (_, i) =>
    i < 100 ? `using P${i}` : `x${i} = foo(x, "abc $(y)", 'c', 3.0) # c`,
  ).join("\n");
  const before = performance.now();
  assert.equal(named(long).length, 100);
  assert.ok(performance.now() - before < 400, `${Math.round(performance.now() - before)} ms`);
});
