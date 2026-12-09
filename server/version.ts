// Which Julix this is, and which docs F1 and Learn more open.
import fs from "node:fs";

/** Julix's version: package.json's (the release ships it beside server/), so About says what is installed (QA 0.4.0 N1). */
export const VERSION: string = (() => {
  try {
    return JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version ?? "unknown";
  } catch {
    return "unknown";
  }
})();
/** The version of the docs F1 and Learn more open: a release's own (scripts/pack.sh writes `docs` into the
 *  package.json it ships, when the commit is the release's tag), else "next": a checkout or a build of main. */
export const DOCS_VERSION: string = (() => {
  try {
    const v = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).docs;
    return typeof v === "string" && v ? v : "next";
  } catch {
    return "next";
  }
})();
