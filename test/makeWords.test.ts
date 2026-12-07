// Make a package from these…'s words in Julix (julix#114; make-package-p7-3a9f.html, sections 2 and 3), the same as
// Simplicial's and Malachite's: the menu item's why, the lead, the licence's hint. The toasts (made,
// installing, refused) are the kit's MakePackage's, tested in paperboat-ui (test/makeFlow.test.ts) and here in makeUi.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MAKE_WHY, licenceHint, makeLead } from "../client/makeWords.ts";

test("the item's why, when nothing is chosen (the kit's makeItem has the rest)", () => {
  assert.equal(MAKE_WHY, "choose files in Files first: Shift or Ctrl click");
});

test("the lead and the licence's hint", () => {
  assert.match(makeLead, /^From Julix: the scripts you selected\./);
  assert.equal(licenceHint(["julia-package"]), "code: MIT; free, always");
  assert.equal(licenceHint(["julia-package", "subsystem-library"]), undefined, "a mix: the kit's own words");
  assert.equal(licenceHint([]), undefined);
});
