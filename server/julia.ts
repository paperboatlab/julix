// The Julia code Julix sends its session, kept as Julia in server/julia/*.jl: each file's leading comment lines say
// what it does, and `{{NAME}}` in its code is a value the server fills in.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "julia");
const read = new Map<string, string>();

/** `server/julia/<name>.jl` without its leading comments, each `{{KEY}}` replaced by `values[KEY]` (in one pass, so a
 *  value is never read as code to fill in); a key the code names but `values` lacks is an error. */
export function julia(name: string, values: Record<string, string | number> = {}): string {
  let code = read.get(name);
  if (code === undefined) {
    code = fs
      .readFileSync(path.join(DIR, `${name}.jl`), "utf8")
      .replace(/^(#.*\n)+/, "")
      .replace(/\n$/, "");
    read.set(name, code);
  }
  return code.replace(/\{\{([A-Z_]+)\}\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`server/julia/${name}.jl: no value for {{${key}}}`);
    return String(values[key]);
  });
}
