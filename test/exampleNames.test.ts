// What the page suggests trying names an example that exists: the Figures card's empty note once offered
// 03-figures.jl, which no example is (the Doc bot, julix#175). Julix's examples are paperboat-examples' julix ones.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

// by the name the search shows (their example.toml's)
const EXAMPLES = ["01 Numerics", "02 Notebook", "03 JulixPlot", "04 Cart-Pole Swing-Up"];

test("every example the page names is one of Julix's", () => {
  const dir = new URL("../client/", import.meta.url);
  const named: string[] = [];
  for (const f of fs.readdirSync(dir).filter((f) => /\.tsx?$/.test(f))) {
    for (const m of fs.readFileSync(new URL(f, dir), "utf8").matchAll(/\bthe example (\d\d[^."`]+)/g)) named.push(m[1]);
  }
  assert.ok(named.length > 0, "the Figures card's empty note names an example");
  for (const n of named) assert.ok(EXAMPLES.includes(n), `${n} is no example of Julix's (${EXAMPLES.join(", ")})`);
});
