// Breakpoints follow their line when lines are added or removed above them (client/breakpointLines.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { followLines } from "../client/breakpointLines.ts";

const SCRIPT = ["using JulixPlot", "a = 1", "for i in 1:3", "    println(i)", "end", "b = 2"].join("\n");

/** Where the breakpoints on `lines` of `before` are once the script reads `after`. */
const at = (lines: number[], after: string, before = SCRIPT) => {
  const list = lines.map((line) => ({ line, enabled: true, condition: "" }));
  return (followLines(list, before, after) ?? list).map((b) => b.line);
};
const edit = (f: (lines: string[]) => void, script = SCRIPT) => {
  const lines = script.split("\n");
  f(lines);
  return lines.join("\n");
};

test("lines added or removed above a breakpoint move it with its line", () => {
  assert.deepEqual(
    at(
      [4, 6],
      edit((l) => l.splice(1, 0, "x = 0", "", "y = 0")),
    ),
    [7, 9],
  );
  assert.deepEqual(
    at(
      [4, 6],
      edit((l) => l.splice(0, 2)),
    ),
    [2, 4],
  );
  // Enter at the start of its own line pushes it down; at its end, or below it, leaves it
  assert.deepEqual(
    at(
      [4],
      edit((l) => l.splice(3, 0, "")),
    ),
    [5],
  );
  assert.deepEqual(
    at(
      [4],
      edit((l) => l.splice(4, 0, "")),
    ),
    [4],
  );
  assert.deepEqual(at([4], `${SCRIPT}\nc = 3`), [4]);
});

test("a rewritten line keeps its breakpoint, a removed one takes it away", () => {
  assert.deepEqual(
    at(
      [4],
      edit((l) => (l[3] = "    println(i + 1)")),
    ),
    [4],
  );
  // split in two, joined to the one above, indented
  assert.deepEqual(
    at(
      [2],
      edit((l) => l.splice(1, 1, "a =", "    1")),
    ),
    [2],
  );
  assert.deepEqual(
    at(
      [2],
      edit((l) => l.splice(0, 2, "using JulixPlota = 1")),
    ),
    [1],
  );
  assert.deepEqual(
    at(
      [3, 4],
      edit((l) => l.splice(2, 3, "    for i in 1:3", "        println(i)", "    end")),
    ),
    [3, 4],
  );
  assert.deepEqual(
    at(
      [2, 6],
      edit((l) => l.splice(1, 1)),
    ),
    [5],
  );
  assert.deepEqual(at([1, 4], ""), [1]);
});

test("a line moved takes its breakpoint along", () => {
  assert.deepEqual(
    at(
      [2],
      edit((l) => l.splice(1, 2, l[2], l[1])),
    ),
    [3],
  );
  assert.deepEqual(
    at(
      [6],
      edit((l) => l.splice(0, 0, ...l.splice(5, 1))),
    ),
    [1],
  );
});

test("two edits at once, as a file read again from the disk may hold, each move what is below them", () => {
  const after = edit((l) => {
    l.splice(5, 0, "# before b");
    l.splice(1, 0, "# before a");
  });
  assert.deepEqual(at([2, 4, 6], after), [3, 5, 8]);
});

test("conditions and switched-off breakpoints go along, and nothing to move is null", () => {
  const list = [{ line: 2, enabled: false, condition: "a > 0" }];
  assert.deepEqual(followLines(list, SCRIPT, `# one more\n${SCRIPT}`), [
    { line: 3, enabled: false, condition: "a > 0" },
  ]);
  assert.equal(followLines(list, SCRIPT, `${SCRIPT}\n`), null);
});
