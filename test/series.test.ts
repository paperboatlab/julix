import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type * as Results from "../client/board/boardResults.ts";
import { screenSamples, seriesLayers } from "../client/seriesPlot.ts";
import { julia } from "../server/julia.ts";
import { parseValues, seriesCode } from "../server/session.ts";
import { isSeriesEdit } from "../shared/series.ts";
import { readPinned } from "../shared/boards.ts";
import type { SeriesMeta, SeriesValues } from "../shared/types.ts";
import { variable } from "./boardPage.ts";
import { bundled } from "./bundle.ts";
import { tempDir } from "./helpers.ts";
import type * as Kit from "./pbrKit.ts";
import { noService, written } from "./pbrService.ts";

const { seriesLayerColor } = await bundled<typeof import("../client/seriesColor.ts")>("client/seriesColor.ts");

const meta: SeriesMeta = {
  name: "u",
  unit: "V",
  interpolation: "hold",
  shape: [1, 1],
  labels: ["command"],
  start: "2026-01-01T00:00:00Z",
  dt: null,
  description: null,
  dtype: "f64",
  events: [{ t: "1.0", name: "on", kind: "step", value: "1", note: "first,\nsecond" }],
};
function decoded(text: string) {
  const v = parseValues(text);
  assert.ok(v?.kind === "series" && v.meta);
  return v;
}
const sample = decoded(`S${JSON.stringify(meta)}\n0,1,1,2\n0,0,1,missing`);
test("series channels are row-major, including singleton dimensions, without flattening ordinary arrays", () => {
  for (const [shape, labels] of [
    [[], ["u"]],
    [[1], ["u[1]"]],
    [[1, 1], ["u[1,1]"]],
    [
      [2, 2],
      ["u[1,1]", "u[1,2]", "u[2,1]", "u[2,2]"],
    ],
  ] as const) {
    const header = JSON.stringify({ ...meta, shape, labels: null });
    const s = decoded(`S${header}\n0${"\n5".repeat(labels.length)}`);
    assert.deepEqual(
      s.channels.map((c) => c.label),
      labels,
    );
    assert.equal(parseValues(`S${header}\n0,1\n5`), null);
  }
  assert.deepEqual(parseValues("m1;1,2"), { kind: "matrix", rows: [[1], [2]] });
  assert.equal(sample.channels[0].unit, "V");
  assert.equal(sample.channels[0].label, "command");
  assert.deepEqual(sample.meta?.events, meta.events);
  const requested: number[] = [];
  const layers = seriesLayers(sample, 200, (i) => {
    requested.push(i);
    return i < 0 ? "muted" : `channel-${i}`;
  });
  assert.deepEqual(
    layers.map((l) => l.kind),
    ["stairs", "vlines"],
  );
  assert.deepEqual(requested, [0, -1]);
  const [trace, event] = layers;
  assert.ok(trace.kind === "stairs");
  if (trace.kind === "stairs") {
    assert.equal(trace.color, "channel-0");
    assert.deepEqual(trace.x, [0, 1, 1, 1, 1, 2, 2]);
    assert.deepEqual(trace.y, [0, 0, 0, 0, 1, 1, NaN]);
  }
  if (event.kind === "vlines") assert.equal(event.color, "muted");
  assert.equal(
    seriesLayers({ ...sample, meta: { ...meta, interpolation: "none" } }, 100, () => "ink")[0].kind,
    "scatter",
  );
});

test("series channels use the public kit colors and event markers keep muted theme ink", () => {
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const oldComputedStyle = Object.getOwnPropertyDescriptor(globalThis, "getComputedStyle");
  const root = { dataset: { theme: "light" } } as unknown as HTMLElement;
  const tokens = new Map([
    ["--series-1", "#123456"],
    ["--series-2", "#abcdef"],
    ["--text-muted", "#445566"],
    ["--grey-650", "#55554f"],
    ["--night-650", "#bdbdb8"],
  ]);
  Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: root } });
  Object.defineProperty(globalThis, "getComputedStyle", {
    configurable: true,
    value: () => ({ getPropertyValue: (name: string) => tokens.get(name) ?? "" }),
  });
  try {
    assert.equal(seriesLayerColor(0, root), "#123456");
    assert.equal(seriesLayerColor(7, root), "#abcdef");
    assert.equal(seriesLayerColor(-1, root), "#445566");
    tokens.delete("--text-muted");
    assert.equal(seriesLayerColor(-1, root), "#55554f");
    root.dataset.theme = "dark";
    assert.equal(seriesLayerColor(-1, root), "#bdbdb8");
    tokens.set("--series-1", "#654321");
    assert.equal(seriesLayerColor(6, root), "#654321");
    assert.equal(seriesLayerColor(2, root), "#1baf7a");
  } finally {
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (oldComputedStyle) Object.defineProperty(globalThis, "getComputedStyle", oldComputedStyle);
    else Reflect.deleteProperty(globalThis, "getComputedStyle");
  }
});
test("edits address one field or cells, with time in column zero", () => {
  assert.ok(
    isSeriesEdit({
      cells: [
        [1, 0, 0],
        [2, 16, "missing"],
      ],
    }),
  );
  for (const patch of [
    { cells: [[0, 1, 1]] },
    { cells: [[2, 17, 1]] },
    { cells: [[2, 1, "text"]] },
    { name: "x", unit: "m" },
    { interpolation: "spline" },
  ])
    assert.equal(isSeriesEdit(patch), false);
});
async function save(values: SeriesValues[]) {
  const { boardResults, boardOf } = await bundled<typeof Results>("client/board/boardResults.ts");
  const cards = values.map((_, i) => variable(`v${i}`, `s${i}`));
  const shown = Object.fromEntries(
    cards.map((c, i) => [
      c.id,
      readPinned({
        kind: "variable",
        name: c.name,
        type: "Series",
        summary: "",
        time: "2026-01-01T00:00:00Z",
        values: values[i],
      }),
    ]),
  );
  const board = { name: "Signals", columns: 6, cards };
  const { bytes, manifest } = await written(boardResults({ board, created: new Date(), shown }));
  assert.equal(boardOf(manifest)?.cards.length, cards.length);
  return bytes;
}
test("a thinned plot keeps extrema, the file keeps every row and per-signal events", { skip: noService }, async () => {
  const t = Array.from({ length: 100003 }, (_, i) => i);
  const v = t.map(() => 0 as number);
  v[37] = 6;
  v[38] = -2;
  const points = screenSamples(t, v, 300);
  assert.ok(points.x.length < 1000 && points.y.includes(6) && points.y.includes(-2));
  assert.equal(points.x.at(-1), 100002);
  const s = { ...sample, t, channels: [{ label: "command", values: v }] };
  const kit = await bundled<typeof Kit>("test/pbrKit.ts");
  const result = await kit.readResults(await save([s, sample]));
  assert.equal(result.manifest.kind_version, "1.1");
  for (const part of result.pbr.parts) assert.equal(await result.pbr.check(part.path), "ok");
  const data = await result.readTable("v0");
  assert.deepEqual(Array.from(data["u[1,1]"].values as Float64Array), v);
  assert.deepEqual(
    (await result.events()).map((e) => [e.signal, e.note]),
    [
      ["u", meta.events[0].note],
      ["u-2", meta.events[0].note],
    ],
  );
});
const project = process.env.JULIX_SERIES_PROJECT;
test("Julia session edits and standalone Board signals round trip through JulixBase", {
  skip: (!project && "set JULIX_SERIES_PROJECT to the instantiated test/series project") || noService,
  timeout: 120_000,
}, async () => {
  const run = (input: string) =>
    execFileSync("julia", ["--startup-file=no", `--project=${project}`, "-"], {
      input: `using JulixBase, Dates\n${input}`,
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, PAPERBOAT_PBR: "" },
    });
  const values = (name: string, limit = 16) => julia("values", { VARIABLE: name, LIMIT: limit });
  const source = `
 s=Series(reshape([1.,2.,3.],3,1,1);dt=0.5,name="a",labels=["x"],start=DateTime(2026),events=[Event(0.5,"change";kind="start",value="on",note="a,b")],description="note")
 b=Series(reshape([true,false],2,1);dt=1,name="flag")
 w=Series(reshape(collect(1:36),2,3,6);dt=1,name="wide")
 z=Series([missing,typemax(Int64)];dt=1,name="z")
 large=Series(collect(1:100003);dt=0.25,name="full trace")
 `;
  const edits = [
    { name: "speed" },
    { unit: "m/s" },
    { interpolation: "hold" as const },
    { cells: [[2, 1, 12.25]] as [number, number, number][] },
  ]
    .map((p) => seriesCode("s", p))
    .join("\n");
  const printed = run(`${source}\n${edits}
 ${julia("series-info", { VARIABLES: "s, b, z, w" })}
 @assert only(s(0.75))==12.25 && s.name=="speed" && s.unit=="m/s"
 try
 ${seriesCode("s", { cells: [[1, 0, 4]] })}
 catch err
 @assert err isa ArgumentError
 end
 @assert first(s.t)==0
 ${seriesCode("z", { cells: [[1, 1, "9007199254740993"]] })}
 @assert z.value[1]==9007199254740993
 ${seriesCode("z", { cells: [[1, 1, "missing"]] })}
 ${seriesCode("b", { cells: [[2, 0, 2]] })}
 @assert b.dt===nothing && b.t[2]==2
 b=Series(reshape([true,false],2,1);dt=1,name="flag")
 ${seriesCode("w", { cells: [[2, 7, 456]] })}
 @assert w.value[2,2,1]==456
 p=Series([1.,2.,3.];dt=1,name="p")
 ${seriesCode("p", { cells: [[2, 1, "missing"]] })}
 @assert isequal(p.value,[1,missing,3])
 m=Series([1 2;3 4];dt=1,name="m")
 ${seriesCode("m", { cells: [[1, 2, "missing"]] })}
 @assert isequal(m.value,[1 missing;3 4])
 try
 ${seriesCode("m", { cells: [[2, 0, "missing"]] })}
 catch err
 @assert err isa ArgumentError
 end
 @assert m.t==[0,1]
 ${["s", "b", "z", "w", "w", "large", "p"].map((n, i) => `print("|||")\n${values(n, i === 4 ? 100 : 16)}`).join("\n")}`);
  assert.match(printed, /"size":\[3,1,1\]/);
  const [s, b, z, preview, w, large, p] = printed.split("|||").slice(1).map(decoded);
  assert.deepEqual(p.channels[0].values, [1, "missing", 3]);
  assert.deepEqual(s.meta?.shape, [1, 1]);
  assert.equal(preview.channels.length, 16);
  assert.equal(w.channels.length, 18);
  assert.equal(seriesLayers(w, 300, () => "ink").length, 16);
  assert.deepEqual(z.channels[0].values, ["missing", "9223372036854775807"]);
  const layer = seriesLayers(large, 340, () => "ink")[0];
  assert.ok(layer.kind === "lines" && layer.x.length < 1000);
  assert.equal(large.t.length, 100003);
  const tmp = tempDir("series-");
  try {
    const file = path.join(tmp, "series.pbr");
    fs.writeFileSync(file, await save([s, b, z, w, large]));
    run(`${source}\n${edits}
 ${seriesCode("w", { cells: [[2, 7, 456]] })}
 r=load_results(${JSON.stringify(file)})
 for before in (s,b,z,w,large)
 after=r[before.name]
 for field in fieldnames(typeof(before))
 @assert isequal(getfield(before,field),getfield(after,field)) (before.name,field,getfield(after,field))
 end
 end`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a flow run's recorded series are listed and read by their names", {
  skip: !project && "set JULIX_SERIES_PROJECT to the instantiated test/series project",
  timeout: 120_000,
}, () => {
  // a run as a To series block leaves it: its samples, and the recording's name, unit and interpolation. Neither script
  // reads its station, which only a built one can give: an empty one stands in
  const input = `using JulixBase, Dates
 using JulixBase: FlowRun, Record, recording, OrderedDict
 records = [Record("rec", "in", t, false, v) for (t, v) in ((0.0, 0.0), (0.5, 1.5), (1.0, 2.0))]
 recordings = OrderedDict("w_meas" => recording(Dict("node" => "rec", "name" => "w_meas", "unit" => "rad/s")))
 station = ccall(:jl_new_struct_uninit, Any, (Any,), JulixBase.Station)
 out = FlowRun("step.psf", records, Dict("w_meas" => [1, 2, 3]), true, String[], station, nothing, Any[], "", nothing,
               Dict{String, Any}(), now(), now(), Any[], recordings)
 plain = 1.0
 ${julia("series-info", { VARIABLES: "out, plain" })}
 print("|||")
 ${julia("values", { VARIABLE: 'out["w_meas"]', LIMIT: 16 })}`;
  const printed = execFileSync("julia", ["--startup-file=no", `--project=${project}`, "-"], {
    input,
    encoding: "utf8",
    env: { ...process.env, PAPERBOAT_PBR: "" },
  });
  const [rows, read] = printed.split("|||");
  const [variable, row] = rows.trim().split("\t");
  assert.equal(variable, "1", "the run's line, and none for a number");
  assert.deepEqual(JSON.parse(row), {
    recorded: [{ name: "w_meas", size: [3], unit: "rad/s", span: "0.0–1.0 s" }],
  });
  const w = decoded(read);
  assert.deepEqual(w.t, [0, 0.5, 1]);
  assert.deepEqual(w.channels, [{ label: "w_meas", unit: "rad/s", values: [0, 1.5, 2] }]);
});

test("loaded results say which file of the folder they are, and a results file's variable gets a name nothing has", {
  skip: !project && "set JULIX_SERIES_PROJECT to the instantiated test/series project",
  timeout: 120_000,
}, () => {
  const tmp = tempDir("julix-loaded-"),
    dir = path.join(tmp, "ws");
  fs.mkdirSync(path.join(dir, "runs"), { recursive: true });
  // an example's session has a copy of the folder: a file of it is the example's until a script writes it again
  const input = `using JulixBase
 ENV["PAPERBOAT_PROJECT"] = ${JSON.stringify(dir)}
 rows(n) = (t = [0.0, 1.0], x = [n, n])
 cd(${JSON.stringify(dir)})
 save_results("runs/a.pbr", rows(1.0))
 save_results("runs/b.pbr", rows(1.0))
 save_results("../elsewhere.pbr", rows(1.0))
 inside, outside = load_results("runs/a.pbr"), load_results("../elsewhere.pbr")
 cp(pwd(), "../copy")
 cd("../copy")
 copied = load_results("runs/a.pbr")
 save_results("runs/b.pbr", rows(2.0))
 changed = load_results("runs/b.pbr")
 ${julia("series-info", { VARIABLES: "inside, outside, copied" })}
 print("|||")
 ENV["JULIX_SCRATCH"] = pwd()
 ${julia("series-info", { VARIABLES: "copied, changed" })}
 taken = 1
 for names in (["motor", "motor_2"], ["taken", "taken_2"], ["step", "step_2"], ["end", "end_2"])
   print("|||")
   ${julia("load-results", { NAMES: "names...", FILE: '"runs/a.pbr"' })}
 end
 cd("runs")
 print("|||")
 ${julia("load-results", { NAMES: '"motor"', FILE: '"runs/a.pbr"' })}`;
  try {
    const printed = execFileSync("julia", ["--startup-file=no", `--project=${project}`, "-"], {
      input,
      encoding: "utf8",
      env: { ...process.env, PAPERBOAT_PBR: "" },
    });
    const [there, scratch, ...names] = printed.split("|||");
    assert.deepEqual(there.trim().split("\n"), ['1\t{"results":"runs/a.pbr"}'], "only a file of the folder");
    assert.deepEqual(scratch.trim().split("\n"), ['1\t{"results":"runs/a.pbr"}'], "and one that is still as it was");
    const from = ["runs/a.pbr", "runs/a.pbr", "runs/a.pbr", "runs/a.pbr", "a.pbr"];
    assert.deepEqual(
      names,
      ["motor", "taken_2", "step_2", "end_2", "motor"].map((name, i) => `${name}\t${from[i]}`),
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

/** A guide page's `julia` blocks in their order, each with the output the page shows after it; of its section `of`
 *  alone, where one is named. */
function pageCode(page: string, of?: string) {
  const text = fs.readFileSync(new URL(`../docs/${page}`, import.meta.url), "utf8");
  const part = of === undefined ? text : text.split(/^## /m).find((s) => s.startsWith(`${of}\n`));
  assert.ok(part, `${page} has its section ${of}`);
  return [...part.matchAll(/```julia\n([\s\S]*?)```\n(?:\n```text\n([\s\S]*?)```)?/g)].map((m) => ({
    code: m[1],
    says: m[2]?.trim(),
  }));
}

test("the guide's script saves its results files and reads them back as the page says", {
  skip: !project && "set JULIX_SERIES_PROJECT to the instantiated test/series project",
  timeout: 120_000,
}, () => {
  const tmp = tempDir("julix-guide-");
  const blocks = [
    ...pageCode("guides/share/save-results.md"),
    ...pageCode("guides/see-results/inspect-a-time-series.md", "Look at a results file"),
  ];
  assert.equal(blocks.length, 4);
  // each block as a cell of a new script: what it is worth is shown as the REPL shows it
  const input = `cd(${JSON.stringify(tmp)})
 shown = []
 for code in ${JSON.stringify(blocks.map((b) => b.code)).replaceAll("$", "\\$")}
   value = include_string(Main, code)
   push!(shown, sprint(show, MIME"text/plain"(), value))
 end
 ${julia("series-info", { VARIABLES: "tank" })}
 join(stdout, ("|||" * s for s in shown))
 print("|||", join(keys(tank), " "), "|||")
 fit_read = load_results("fit.pbr")
 print(fit_read["level"].unit, " ", join((p.name * "=" * p.value * p.unit for p in fit_read.parameters), " "))`;
  try {
    const printed = execFileSync("julia", ["--startup-file=no", `--project=${project}`, "-"], {
      input,
      encoding: "utf8",
      env: { ...process.env, PAPERBOAT_PBR: "", PAPERBOAT_PROJECT: tmp },
    });
    const [rows, ...said] = printed.split("|||");
    assert.equal(rows.trim(), '1\t{"results":"tank.pbr"}', "Julix lists the file's signals under `tank`");
    assert.deepEqual(
      blocks.map((b, i) => b.says && said[i]),
      blocks.map((b) => b.says),
    );
    assert.ok(blocks.some((b) => b.says));
    assert.deepEqual(said.slice(blocks.length), ["level flow", "cm K=4.97cm tau=1.42s"]);
    assert.deepEqual(fs.readdirSync(tmp).sort(), ["fit.pbr", "tank.pbr"]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
