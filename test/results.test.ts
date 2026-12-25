import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRun, resultsOf } from "../client/results.ts";

test("a run's top-level lines: names, functions, figures; a block's lines are its own", () => {
  const code = [
    "using JulixPlot",
    "t = range(0, 60; length = 300)",
    "K̂, ζ̂ = fit.x",
    "kp★, ki★ = 1, 2",
    "J(p) = sum(abs2, p)",
    "function nm(f, x0)",
    "    n = length(x0)",
    "    for i in 1:n",
    "        n += 1",
    "    end",
    "end",
    "x == 1",
    "fig = Figure(; size = (960, 720))",
    'lines!(ax, t, h; label = "fit")',
    "for k in 1:3",
    "    lines!(ax, t, k .* t)",
    "end",
    "C .+= 1   # in place",
  ].join("\n");
  const r = resultsOf(code, 10);
  assert.deepEqual(
    r.map((x) => [x.line, x.names, x.fn, x.plot]),
    [
      [11, ["t"], false, false],
      [12, ["K̂", "ζ̂"], false, false],
      [13, ["kp★", "ki★"], false, false],
      [14, [], true, false],
      [15, [], true, false],
      [22, ["fig"], false, true],
      [23, [], false, true],
      [27, ["C"], false, false],
    ],
  );
});

test("a run replaces its lines' results; a failed one clears them; the console has none", () => {
  const run = (id: string, line: number, code: string, state = "done") => ({
    id,
    kind: "cell",
    source: "a.jl",
    line,
    code,
    state,
    outputs: [],
  });
  let m = applyRun({}, run("1", 1, "x = 1\ny = 2\nz = 3"));
  m = applyRun(m, run("2", 2, "y = 5"));
  assert.deepEqual(
    m["a.jl"].map((e) => [e.r.line, e.run]),
    [
      [1, "1"],
      [3, "1"],
      [2, "2"],
    ],
  );
  m = applyRun(m, run("3", 1, "x = oops", "failed"));
  assert.deepEqual(
    m["a.jl"].map((e) => e.r.line),
    [3, 2],
  );
  assert.equal(applyRun(m, { ...run("4", 1, "q = 1"), kind: "console" }), m);
});

/** The figure each line of a finished run opens, by line. */
function opens(code: string, figures: number) {
  const outputs = Array.from({ length: figures }, (_, i) => ({ type: "figure", n: i + 1 }));
  const m = applyRun({}, { id: "1", kind: "file", source: "a.jl", line: 1, code, state: "done", outputs });
  return Object.fromEntries(m["a.jl"].map((e) => [e.r.line, e.fig]));
}

test("a line opens the figure it drew into, not the run's last one", () => {
  // each figure shown before the next is made, the last as the run's value
  assert.deepEqual(
    opens(
      ["fig = Figure()", "ax = Axis(fig[1, 1])", "lines!(ax, t, x)", "display(fig)", "fig = Figure()", "fig"].join(
        "\n",
      ),
      2,
    ),
    { 1: 1, 2: 1, 3: 1, 5: 2 },
  );
  // both made first, then shown
  assert.deepEqual(
    opens(
      [
        "f1 = Figure(); ",
        "f2 = Figure()",
        "a2 = Axis(f2[1, 1])",
        "lines!(Axis(f1[1, 1]), t, x)",
        "lines!(a2, t, y)",
        "display(f1)",
        "display(f2)",
      ].join("\n"),
      2,
    ),
    { 1: 1, 2: 2, 3: 2, 4: 1, 5: 2 },
  );
  // no name: the plot makes a figure, a ! call draws into the one made last
  assert.deepEqual(opens(["display(lines(t, x))", "lines(t, y)", "lines!(t, z)", "current_figure()"].join("\n"), 2), {
    1: 1,
    2: 2,
    3: 2,
  });
  // a display in a loop: the code's figures don't add up to the run's, so every line opens the last
  assert.deepEqual(
    opens(["f = Figure()", "for k in 1:3", "    display(f)", "end", "g = Figure()", "g"].join("\n"), 4),
    {
      1: 4,
      5: 4,
    },
  );
});
