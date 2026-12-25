// Which Julix this is, and which version of the docs a message's Learn more names.
import fs from "node:fs";

/** Julix's version: package.json's (the release ships it beside server/), so About says what is installed (QA 0.4.0 N1). */
export const VERSION: string = (() => {
  try {
    return JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version ?? "unknown";
  } catch {
    return "unknown";
  }
})();
/** The docs version in a message's Learn more address: a release's own (scripts/pack.sh writes `docs` into the
 *  package.json it ships, when the commit is the release's tag), else "next": a checkout or a build of main. The docs
 *  window reads the id from that address and opens the docs this build made (dist/docs). */
export const DOCS_VERSION: string = (() => {
  try {
    const v = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).docs;
    return typeof v === "string" && v ? v : "next";
  } catch {
    return "next";
  }
})();
