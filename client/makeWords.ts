// Make a package from these…'s words in Julix (julix#114; make-package-p7-3a9f.html, sections 2 and 3), the same as
// Simplicial's (make.ts) and Malachite's (makeWords.ts). Pure: the dialog is the kit's MakePackageDialog
// (client/MakePackage.tsx), the work `paperboat package make` (server/make.ts).
import type { MenuItem } from "@paperboatlab/ui";
import type { Made } from "../server/make.ts";

export type { Made };

export const MAKE_LABEL = "Make a package from these…";
export const MAKE_WHY = "choose files in Files first: Shift or Ctrl click";

/** The Files menu's item and the command search's: how many files, or why it can't yet. */
export function makeItem(files: readonly string[], run: () => void): MenuItem {
  return files.length
    ? { id: "make-package", label: MAKE_LABEL, meta: `${files.length} file${files.length === 1 ? "" : "s"}`, run }
    : { id: "make-package", label: MAKE_LABEL, run, disabled: true, why: MAKE_WHY };
}

/** Over the fields: what Julix makes of them (the mockup's Julix card). */
export const makeLead = "From Julix: the scripts you selected. They become a Julia package that includes them and exports their top-level functions; add files of other kinds if you like.";

/** Beside the licence when it is all code: a Julia package alone. A mix keeps the kit's own words. */
export const licenceHint = (kinds: readonly string[]) => (kinds.length === 1 && kinds[0] === "julia-package" ? "code: MIT; free, always" : undefined);

/** While it installs, after the make. */
export const makingNote = (m: Made) => ({ title: `Making ${m.name}`, detail: `made in ${m.shown} · installing it for you…` });

/** Refused before anything is written: make's own first line. */
export const refusedNote = (name: string, why: string) => ({ title: `${name} can't be made`, detail: `${why.split("\n")[0]} · nothing was written` });

/** The toast when it is made: where, and whether it was installed for you (with how many add-ons) or why not. */
export function madeNote(m: Made): { title: string; detail: string; failed: boolean } {
  const at = `in ${m.shown}`;
  if (m.why) return { title: `${m.name} ${m.version} made, not installed`, detail: `${at} · ${m.why}`, failed: true };
  if (m.installed === null) return { title: `${m.name} ${m.version} made`, detail: at, failed: false };
  return { title: `${m.name} ${m.version} made`, detail: `${at} · installed for you · ${m.installed} add-on${m.installed === 1 ? "" : "s"}`, failed: false };
}
