// The packages a script names in its `using` and `import`, read by the editor's Julia grammar (@paperboatlab/ui): it
// gives a flat row of tokens. Only the lines with one of those words are read by it, so a long script costs no more
// than a short one; comments and strings are blanked first, so a line inside one is never taken for code. Whether each
// name is a package, and whether it is installed, is the server's to say (server/needs.ts).

type Tree = { iterate(spec: { enter(node: { name: string; from: number; to: number }): void }): void };
type Parser = { parse(text: string): Tree };

/** A `using` or `import` statement (or several on a line): its lines (from 1), its code and the packages it names. */
export type Import = { from: number; to: number; code: string; names: string[] };

const NAME = /^[\p{L}_][\p{L}\p{N}_!]*$/u;

/** `text` with what its comments, strings and characters hold turned to spaces (line ends kept): what is left is
 *  code. */
export function codeOf(text: string): string {
  const hidden: [number, number][] = [];
  const lineEnd = (from: number) => {
    const at = text.indexOf("\n", from);
    return at < 0 ? text.length : at;
  };
  // `#= … =#` holds others like it
  const comment = (from: number) => {
    const mark = /#=|=#/g;
    mark.lastIndex = from;
    let open = 0;
    for (let m = mark.exec(text); m; m = mark.exec(text)) {
      open += m[0] === "#=" ? 1 : -1;
      if (!open) return mark.lastIndex;
    }
    return text.length;
  };
  /** Where the string or command that opened before `i` closes. `$( … )` in it is code, with strings of its own. */
  const string = (i: number, mark: string, raw: boolean): number => {
    while (i < text.length) {
      if (text[i] === "\\") i += 2;
      else if (text.startsWith(mark, i)) return i;
      else if (!raw && text.startsWith("$(", i)) i = code(i + 2, true) + 1;
      else i++;
    }
    return text.length;
  };
  /** Code from `i` on: to the `)` that ends an interpolation, else to the end. */
  const code = (i: number, interpolated: boolean): number => {
    const at = /#=|#|"""|"|`|'|\(|\)/g;
    let open = 0;
    at.lastIndex = i;
    for (let m = at.exec(text); m; m = at.exec(text)) {
      const [mark] = m;
      const from = m.index;
      const before = text[from - 1] ?? "";
      let end = at.lastIndex;
      if (mark === "(") open++;
      else if (mark === ")") {
        if (interpolated && !open) return from;
        open--;
      } else if (mark === "#" || mark === "#=") {
        end = mark === "#" ? lineEnd(from) : comment(from);
        hidden.push([from, end]);
      } else if (mark === "'") {
        // after a name or a closing mark it transposes
        const char = /'(\\.[^'\n]*|[^'\\\n])'/uy;
        char.lastIndex = from;
        if (!/[\p{L}\p{N}_!)\]}'.]/u.test(before) && char.test(text)) {
          end = char.lastIndex;
          hidden.push([from + 1, end - 1]);
        }
      } else {
        // a prefixed string (raw"…", r"…") interpolates nothing
        const close = string(end, mark, /[\p{L}\p{N}_]/u.test(before));
        hidden.push([end, close]);
        end = close + mark.length;
      }
      at.lastIndex = end;
    }
    return text.length;
  };
  code(0, false);
  let out = "";
  let kept = 0;
  for (const [from, to] of hidden.sort((a, b) => a[0] - b[0])) {
    if (to <= kept) continue; // inside one already blanked
    const start = Math.max(from, kept);
    out += text.slice(kept, start) + text.slice(start, to).replace(/[^\n]/g, " ");
    kept = to;
  }
  return out + text.slice(kept);
}

/** The first name of each path of each `using` and `import` of `text`: `A` of `using A.B`, `using A: x` and
 *  `import A.B as C`. A relative one (`.Local`, `..M`) names no package. */
function read(tree: Tree, text: string): string[] {
  const tokens: { name: string; text: string; from: number; to: number }[] = [];
  tree.iterate({
    enter(n) {
      if (n.name !== "Document" && n.name !== "comment")
        tokens.push({ name: n.name, text: text.slice(n.from, n.to), from: n.from, to: n.to });
    },
  });
  const found = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];
    if (word.name !== "keyword" || (word.text !== "using" && word.text !== "import")) continue;
    // where in the statement the next token stands: where a path starts, after one of its names, after its `.` or `as`
    let at: "path" | "name" | "dot" | "as" = "path";
    let relative = false;
    let end = word.to;
    for (let j = i + 1; j < tokens.length; j++) {
      const t = tokens[j];
      // a line that ends after a name ends the statement; after `using` or a comma it goes on
      if (at === "name" && text.slice(end, t.from).includes("\n")) break;
      end = t.to;
      const name = t.name !== "keyword" && NAME.test(t.text);
      if (at === "path" && /^\.+$/.test(t.text)) relative = true;
      else if (at === "path" && name) {
        if (!relative) found.add(t.text);
        at = "name";
      } else if (at === "name" && t.text === ",") {
        at = "path";
        relative = false;
      } else if (at === "name" && t.text === ".") at = "dot";
      else if (at === "name" && t.text === "as") at = "as";
      else if ((at === "dot" || at === "as") && name) at = "name";
      else break; // `:` and what follows it are names taken from that package
    }
  }
  return [...found];
}

/** A line that ends so has its statement's next name still to come, on a line after it. */
const GOES_ON = /(?:[,:.]|\b(?:using|import|as))\s*$/;

/** `text` as far as it matters here: to the last `using`, `import` or `Pkg.activate` and the lines a statement may go
 *  on over. */
function upToLast(text: string): string {
  let end = -1;
  for (const m of text.matchAll(/\b(?:using|import)\b|\bPkg\s*\.\s*activate\b/g)) end = m.index;
  for (let more = 0; end >= 0 && more < 50; more++) end = text.indexOf("\n", end + 1);
  return end < 0 ? text : text.slice(0, end);
}

/** The `using` and `import` statements of `text`, by `parser` (the Julia grammar's). None for a script that activates
 *  an environment (`Pkg.activate`): what it can load is then its own to say, and nothing here would know it. */
export function importsIn(text: string, parser: Parser): Import[] {
  if (!/\b(using|import)\b/.test(text)) return [];
  const code = codeOf(upToLast(text));
  if (/\bPkg\s*\.\s*activate\b/.test(code)) return [];
  const lines = code.split("\n");
  const found: Import[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/\b(using|import)\b/.test(lines[i])) continue;
    let to = i;
    for (let last = lines[i]; to + 1 < lines.length && GOES_ON.test(last); ) {
      to++;
      if (lines[to].trim()) last = lines[to];
    }
    const chunk = lines.slice(i, to + 1).join("\n");
    found.push({ from: i + 1, to: to + 1, code: chunk.trim(), names: read(parser.parse(chunk), chunk) });
    i = to;
  }
  return found;
}

/** The names of these statements, each once, in the script's order. */
export const namesOf = (imports: Import[]): string[] => [...new Set(imports.flatMap((i) => i.names))];
