// Make a package from these…'s words in Julix (julix#114; make-package-p7-3a9f.html, sections 2 and 3), the same as
// Simplicial's and Malachite's: the menu item and the palette's, the lead, the licence's hint, and what comes back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MAKE_LABEL, MAKE_WHY, licenceHint, madeNote, makeItem, makeLead, makingNote, refusedNote } from "../client/makeWords.ts";

test("the item: how many files, or why it can't yet", () => {
  const run = () => {};
  assert.equal(MAKE_LABEL, "Make a package from these…");
  assert.deepEqual(makeItem(["src/fit.jl", "src/plot.jl"], run), { id: "make-package", label: "Make a package from these…", meta: "2 files", run });
  assert.deepEqual(makeItem(["src/fit.jl"], run), { id: "make-package", label: "Make a package from these…", meta: "1 file", run });
  assert.deepEqual(makeItem([], run), { id: "make-package", label: "Make a package from these…", run, disabled: true, why: MAKE_WHY });
  assert.equal(MAKE_WHY, "choose files in Files first: Shift or Ctrl click");
});

test("the lead and the licence's hint", () => {
  assert.match(makeLead, /^From Julix: the scripts you selected\./);
  assert.equal(licenceHint(["julia-package"]), "code: MIT; free, always");
  assert.equal(licenceHint(["julia-package", "subsystem-library"]), undefined, "a mix: the kit's own words");
  assert.equal(licenceHint([]), undefined);
});

test("what comes back: made and installed for you, made only, made but its install refused, refused before anything is written", () => {
  const m = { name: "mytools", version: "0.1.0", folder: "/h/packages/mytools", shown: "Pump study/packages/mytools", installed: 1, why: null };
  assert.deepEqual(madeNote(m), { title: "mytools 0.1.0 made", detail: "in Pump study/packages/mytools · installed for you · 1 add-on", failed: false });
  assert.equal(madeNote({ ...m, installed: 3 }).detail, "in Pump study/packages/mytools · installed for you · 3 add-ons");
  assert.deepEqual(madeNote({ ...m, installed: null }), { title: "mytools 0.1.0 made", detail: "in Pump study/packages/mytools", failed: false });
  assert.deepEqual(madeNote({ ...m, installed: null, why: "Mytools uses Plots, which isn't installed" }),
    { title: "mytools 0.1.0 made, not installed", detail: "in Pump study/packages/mytools · Mytools uses Plots, which isn't installed", failed: true });
  assert.deepEqual(makingNote(m), { title: "Making mytools", detail: "made in Pump study/packages/mytools · installing it for you…" });
  assert.deepEqual(refusedNote("mytools", "a package folder mytools is already there\nmore"),
    { title: "mytools can't be made", detail: "a package folder mytools is already there · nothing was written" });
});
