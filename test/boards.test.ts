// A folder's Boards as Julix keeps them (server/boards.ts, shared/boards.ts) without a server: where they are, what a card
// of Julix's is in the file, and what a pinned one keeps (a figure copied from its run, a variable's data as it is sent).
// The file itself, the renames, the revisions and the watch are the kit's, and tested there.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { type TestContext, test } from "node:test";
import { BoardInvalid } from "@paperboatlab/ui/board/file";
import { BoardError } from "@paperboatlab/ui/boards-server";
import { type Board, BOARDS, readPinned } from "../shared/boards.ts";
import { boardsOf, pinFigure } from "../server/boards.ts";
import { Figures } from "../server/figures.ts";
import { Folder, FolderError } from "../server/folder.ts";
import { tempDir } from "./helpers.ts";

/** The Board the design shows (Figure board, "A Board's file"). */
const DESIGN = `name = "Compare damping"
columns = 6

[[card]]
id = "c1"
kind = "figure"          # figure, plot (one plot of a figure, after a split) or variable
script = "pendulum.jl"   # a figure or plot follows figure n of this script's latest run
figure = 1
plot = 2                 # plot cards only: which plot of the figure
size = "L"
at = [0, 0]              # absent: the automatic order

[[card]]
id = "c2"
kind = "variable"
name = "θ"
show = "plot"            # number, table or plot
pinned = "2026-12-14T14:02:11Z"   # the run it keeps; absent: live
`;

const FULL: Board = {
  name: 'Compare "damping" — été\ttab\n\\ end 𝛉',
  columns: 4,
  cards: [
    { id: "c1", kind: "figure", script: "sub dir/pendulum 1.jl", figure: 2, size: "XL", at: [0, 3] },
    { id: "c2", kind: "plot", script: "pendulum.jl", figure: 1, plot: 2, size: "S" },
    { id: "c3", kind: "variable", name: "θ", show: "table", size: "M", pinned: "2026-12-14T14:02:11Z" },
    { id: "ça va", kind: "variable", name: "ω'", size: "L", at: [2, 0] },
    { id: "c5", kind: "figure", script: "a.jl", figure: 1, size: "L", at: [0, 6], span: [3, 2] },
  ],
};

/** Its file, as Julix wrote it before its Boards were the kit's. */
const TEXT = String.raw`name = "Compare \"damping\" — été\ttab\n\\ end 𝛉"
columns = 4

[[card]]
id = "c1"
kind = "figure"
script = "sub dir/pendulum 1.jl"
figure = 2
size = "XL"
at = [0, 3]

[[card]]
id = "c2"
kind = "plot"
script = "pendulum.jl"
figure = 1
plot = 2
size = "S"

[[card]]
id = "c3"
kind = "variable"
name = "θ"
show = "table"
size = "M"
pinned = "2026-12-14T14:02:11Z"

[[card]]
id = "ça va"
kind = "variable"
name = "ω'"
size = "L"
at = [2, 0]

[[card]]
id = "c5"
kind = "figure"
script = "a.jl"
figure = 1
size = "L"
at = [0, 6]
span = [3, 2]
`;

function setup(t: TestContext) {
  const tmp = fs.realpathSync(tempDir("julix-boards-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const boards = boardsOf(new Folder(tmp));
  t.after(() => boards.close());
  return { tmp, dir: path.join(tmp, ".julix", "boards"), boards };
}
const refuses = (fn: () => unknown, status: number, text?: RegExp) =>
  assert.throws(
    fn,
    (e: unknown) =>
      (e instanceof BoardError || e instanceof FolderError) && e.status === status && (!text || text.test(e.message)),
  );

test("where the Boards are: .julix in a folder, .paperboat/julix in a hub, a scratch folder for an example", (t) => {
  const { tmp, dir, boards } = setup(t);
  assert.deepEqual(boards.list(), { boards: [], bad: [], dir, scratch: false });
  const hub = boardsOf(new Folder(tmp, { hub: true }));
  assert.equal(hub.list().dir, path.join(tmp, ".paperboat", "julix", "boards"));
  const scratch = path.join(fs.realpathSync(tempDir("julix-scratch-")), "e");
  t.after(() => fs.rmSync(path.dirname(scratch), { recursive: true, force: true }));
  const example = boardsOf(new Folder(tmp, { locked: () => true, scratch: () => scratch }));
  assert.deepEqual(example.list(), { boards: [], bad: [], dir: path.join(scratch, "boards"), scratch: true });
  for (const b of [hub, example]) b.close();
});

test("the design's file reads as the Board it shows", () => {
  assert.deepEqual(BOARDS.parseBoard(DESIGN), {
    name: "Compare damping",
    columns: 6,
    cards: [
      { id: "c1", kind: "figure", script: "pendulum.jl", figure: 1, size: "L", at: [0, 0] }, // `plot` is a plot card's
      { id: "c2", kind: "variable", name: "θ", show: "plot", size: "M", pinned: "2026-12-14T14:02:11Z" },
    ],
  });
});

test("a Board of before opens, and is written again to the byte", () => {
  assert.equal(BOARDS.writeBoard(FULL), TEXT);
  assert.deepEqual(BOARDS.parseBoard(TEXT), FULL);
});

test("a Console figure's card keeps its run in the file; a run that isn't an id is refused (julix#271)", () => {
  const b: Board = {
    name: "B",
    columns: 6,
    cards: [{ id: "c1", kind: "figure", script: "console", figure: 1, run: "r-3_a", size: "L" }],
  };
  const text = BOARDS.writeBoard(b);
  assert.match(text, /script = "console"\nfigure = 1\nrun = "r-3_a"\n/);
  assert.deepEqual(BOARDS.parseBoard(text), b);
  assert.throws(() => BOARDS.parseBoard(text.replace("r-3_a", "../x")), /run must be a run's id/);
});

test("what is no card of Julix's is said as such, with the card and the field", () => {
  const bad = (card: string, why: RegExp) =>
    assert.throws(
      () => BOARDS.parseBoard(`name = "x"\n[[card]]\nid = "a"\n${card}`),
      (e: unknown) => e instanceof BoardInvalid && why.test(e.message),
      card,
    );
  bad('name = "a"\n', /card 1: kind is missing/);
  bad('kind = "chart"\n', /card 1: kind must be figure, plot, variable/);
  bad('kind = "variable"\n', /card 1: name is missing/);
  bad('kind = "figure"\nscript = "a.jl"\n', /card 1: figure is missing/);
  bad('kind = "plot"\nscript = "a.jl"\nfigure = 1\n', /card 1: plot is missing/);
  bad('kind = "variable"\nname = "a"\nshow = "chart"\n', /card 1: show must be number, table, plot/);
});

const NO_SESSION = { up: () => false, draw: async () => "" };
/** A run's figures as a session leaves them: figure 1 a JulixPlot scene, figure 2 an SVG. */
function aRun(tmp: string) {
  const figures = new Figures(path.join(tmp, ".julix", "figures"), NO_SESSION);
  const run = path.join(tmp, ".julix", "figures", "r1");
  fs.mkdirSync(run, { recursive: true });
  fs.copyFileSync(path.join(import.meta.dirname, "fixtures/scenes/fields.json"), path.join(run, "1.json"));
  fs.writeFileSync(path.join(run, "2.svg"), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  fs.writeFileSync(
    path.join(run, "run.json"),
    JSON.stringify({ id: "r1", kind: "file", source: "a.jl", started: "2026-12-14T14:02:11Z" }),
  );
  return figures;
}

test("a pinned figure: its run's figure copied beside the Board, kept when the run's figures are cleared", (t) => {
  const { tmp, dir, boards } = setup(t);
  const figures = aRun(tmp);
  boards.put("b", { name: "B", cards: [] });
  const scene = pinFigure(boards, "b", "c1", figures, "r1", 1);
  const fields = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/scenes/fields.json"), "utf8"));
  assert.deepEqual(scene, {
    kind: "figure",
    run: "r1",
    n: 1,
    source: "a.jl",
    time: "2026-12-14T14:02:11Z",
    mime: "application/vnd.paperboat.figure+json",
    scene: fields,
  });
  const picture = pinFigure(boards, "b", "c 2", figures, "r1", 2);
  assert.equal(picture.mime, "image/svg+xml");
  assert.equal(Buffer.from(picture.picture ?? "", "base64").toString(), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  assert.equal(picture.scene, undefined);
  assert.deepEqual(fs.readdirSync(path.join(dir, "b")).sort(), ["c%202.json", "c1.json"]);
  // the run's figures cleared: the copies stay, and read as they were kept
  figures.remove("r1");
  assert.deepEqual(boards.pinOf("b", "c1"), scene);
  assert.deepEqual(boards.pinOf("b", "c 2"), picture);
  refuses(() => pinFigure(boards, "b", "c3", figures, "r1", 1), 404);
});

test("a pin's data as the page sends it: a variable's kept, read back, forgotten; what isn't one refused", (t) => {
  const { dir, boards } = setup(t);
  const theta = {
    kind: "variable",
    name: "θ",
    type: "Vector{Float64}",
    summary: "3-element Vector{Float64}",
    values: { kind: "vector", values: [1, "NaN", 3] },
    time: "2026-12-14T14:02:11Z",
  };
  assert.deepEqual(boards.putPin("b", "c1", theta), theta);
  assert.deepEqual(boards.pinOf("b", "c1"), theta);
  // a matrix, a number, none
  for (const values of [
    {
      kind: "matrix",
      rows: [
        [1, 2],
        [3, 4],
      ],
    },
    { kind: "scalar", value: 0.25 },
    // a number with Julia's own text (V2s): 2^53 + 1, 1//3, 0x07 are what that says, not what the double does
    { kind: "scalar", value: "9007199254740993", text: "9007199254740993" },
    { kind: "scalar", value: 0.3333333333333333, text: "1//3" },
    null,
  ])
    assert.deepEqual((boards.putPin("b", "c2", { ...theta, values }) as { values: unknown }).values, values);
  // NaN, Inf and -Inf are kept as text, an integer past 2^53 as its digits; a pin from 0.5.0 kept NaN and ±Inf as null: NaN
  const odd = { kind: "vector", values: ["NaN", "Inf", "-Inf", "123456789012345678901", 2] };
  assert.deepEqual((boards.putPin("b", "c3", { ...theta, values: odd }) as { values: unknown }).values, odd);
  const old = { kind: "series", t: [0, null], channels: [{ label: "y", values: [null, 1] }] };
  assert.deepEqual((boards.putPin("b", "c3", { ...theta, values: old }) as { values: unknown }).values, {
    kind: "series",
    t: [0, "NaN"],
    channels: [{ label: "y", values: ["NaN", 1] }],
  });
  refuses(() => boards.putPin("b", "c1", { ...theta, values: { kind: "vector", values: ["x"] } }), 400, /values/);
  refuses(() => boards.putPin("b", "c1", { ...theta, time: undefined }), 400, /time is missing/);
  refuses(() => boards.putPin("b", "c1", { ...theta, kind: "plot" }), 400, /kind must be/);
  refuses(
    () => boards.putPin("b", "c1", { kind: "figure", run: "r1", n: 1, mime: "x", time: "t" }),
    400,
    /scene or its picture/,
  );
  refuses(() => boards.putPin("../b", "c1", theta), 400);
  assert.deepEqual(boards.pinOf("b", "c1"), theta, "a refused copy leaves the kept one");
  // forgotten: none
  boards.keepPinned("b", "c1", undefined);
  refuses(() => boards.pinOf("b", "c1"), 404);
  // a file that isn't a copy: reported, left as it is
  fs.writeFileSync(path.join(dir, "b", "c9.json"), "{ not json");
  refuses(() => boards.pinOf("b", "c9"), 409);
  assert.equal(fs.readFileSync(path.join(dir, "b", "c9.json"), "utf8"), "{ not json");
  assert.throws(() => readPinned([]), BoardInvalid);
});
