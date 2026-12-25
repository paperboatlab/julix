// Inline results (the Julix mockup): what each top-level line of a run made, shown as a chip at the
// line's right end. A line assigns names (its chip shows their values), defines a function, or draws
// into a figure. Lines inside a block (indented) are skipped: their names are locals, not the session's.

export type LineResult = { line: number; text: string; names: string[]; fn: boolean; plot: boolean };
/** A line's result from one run, and the figure its chip opens (figureLines). */
export type Result = { r: LineResult; run: string; fig?: number };
type Run = {
  id: string;
  kind: string;
  source: string;
  line: number;
  code: string;
  state: string;
  outputs: { type: string; n?: number }[];
};

/** Per file, what its lines made when they last ran: a finished run replaces its lines' results (a failed one clears them). */
export function applyRun(m: Record<string, Result[]>, r: Run): Record<string, Result[]> {
  if (r.kind === "console" || (r.state !== "done" && r.state !== "failed")) return m;
  const end = r.line + r.code.split("\n").length - 1,
    figureOf = figureLines(
      r.code,
      r.line,
      r.outputs.flatMap((o) => (o.type === "figure" && o.n ? [o.n] : [])),
    );
  const kept = (m[r.source] ?? []).filter((e) => e.r.line < r.line || e.r.line > end);
  return {
    ...m,
    [r.source]:
      r.state === "done"
        ? [...kept, ...resultsOf(r.code, r.line).map((x) => ({ r: x, run: r.id, fig: figureOf(x.line) }))]
        : kept,
  };
}

const ID = String.raw`[\p{L}_][\p{L}\p{N}_!\p{M}′-‷★]*`;
const ASSIGN = new RegExp(
  String.raw`^(?:(?:const|global)\s+)?\(?\s*(${ID}(?:\s*,\s*${ID})*)\s*\)?\s*(?:\.?[+\-*/^])?=(?![=>])`,
  "u",
);
const FN = new RegExp(String.raw`^(?:function\s+${ID}|${ID}\s*\([^=]*\)\s*(?:where\s+[^=]*)?=(?![=>]))`, "u");
const PLOT =
  /\b(?:Figure|Axis3?|Colorbar|Legend|axislegend|lines|scatter|scatterlines|heatmap|surface|contourf?|barplot|hist|stem|stairs|band|hlines|vlines|text|mesh|wireframe|image|series)!?\s*\(/;
const KEYWORDS = new Set([
  "for",
  "while",
  "if",
  "elseif",
  "else",
  "let",
  "begin",
  "try",
  "catch",
  "finally",
  "end",
  "return",
  "using",
  "import",
  "module",
  "struct",
  "macro",
  "do",
]);

/** A call that makes a figure of its own: not the `!` form, and not into a place (`lines(fig[1, 2], …)`). */
const MAKES = new RegExp(
  String.raw`\b(?:Figure|lines|scatter|scatterlines|heatmap|surface|contourf?|barplot|hist|stem|stairs|band|hlines|vlines|mesh|wireframe|image|series|text)\s*\((?!\s*${ID}\[)`,
  "u",
);
const WORD = new RegExp(String.raw`(?<![.:\p{L}\p{N}_])${ID}`, "gu");
const SHOW = new RegExp(String.raw`\bdisplay\(\s*(${ID})\s*(\()?`, "gu");

/** Which of a run's `figures` (their numbers, as shown) each line of its `code` drew into. A line draws into the
 *  figure it names (`lines!(ax, …)`: the one `ax` was made in), else one of its own or the one made last; its
 *  figure is shown by a `display` of it, or as the run's value at the end. Julia doesn't say which line showed a
 *  figure, so this reads the code: where the figures it shows don't add up to the run's (a `display` in a loop or
 *  a function), and for a line it can't place, the run's last figure. */
function figureLines(code: string, first: number, figures: number[]): (line: number) => number | undefined {
  const holds = new Map<string, number>(); // a name → its figure, counted as the code makes them
  const drew = new Map<number, number>(); // line → figure
  const shows: { line: number; fig?: number }[] = [];
  let made = 0;
  let last: (typeof shows)[number] = { line: first };
  code.split("\n").forEach((text, i) => {
    const t = text.replace(/#.*$/, "");
    if (!/^[^\s)\]}]/u.test(t)) return; // blank, inside a block, or a statement's next line
    const line = first + i;
    const m = ASSIGN.exec(t);
    const rhs = m ? t.slice(m[0].length) : t;
    let fig = rhs.match(WORD)?.flatMap((w) => holds.get(w) ?? [])[0];
    if (!fig && MAKES.test(rhs)) fig = ++made;
    if (!fig && (PLOT.test(t) || t.includes("current_figure("))) fig = made || undefined;
    for (const name of m?.[1].split(",") ?? [])
      if (fig) holds.set(name.trim(), fig);
      else holds.delete(name.trim());
    if (fig) drew.set(line, fig);
    for (const [, name, call] of t.matchAll(SHOW)) {
      const shown = call ? fig : holds.get(name);
      if (shown) shows.push({ line, fig: shown });
    }
    last = { line, fig };
  });
  const rest = figures.length - shows.length;
  if (rest === 1) shows.push(last);
  return (line) => {
    const fig = drew.get(line);
    let i = shows.findIndex((s) => s.fig === fig && s.line >= line);
    if (i < 0) i = shows.findIndex((s) => s.fig === fig);
    return (rest === 0 || rest === 1 ? figures[i] : undefined) ?? figures.at(-1);
  };
}

/** The results of `code` run from line `first` (1-based). */
export function resultsOf(code: string, first: number): LineResult[] {
  const out: LineResult[] = [];
  let depth = 0; // inside a multi-line block (function … end, for … end): its lines are the block's
  code.split("\n").forEach((text, i) => {
    const t = text.replace(/#.*$/, "").trimEnd();
    const top = depth === 0 && t.length > 0 && !/^\s/.test(t);
    const head =
      /^\s*(?:function|for|while|if|let|begin|try|struct|module|macro|quote)\b/.test(t) ||
      /\bdo\s*(?:\w+(?:\s*,\s*\w+)*)?\s*$/.test(t);
    if (top) {
      const word = t.split(/\W/u)[0];
      const fn = FN.test(t) && !(head && !t.startsWith("function"));
      const m = !fn && !KEYWORDS.has(word) ? ASSIGN.exec(t) : null;
      const names = m ? m[1].split(",").map((s) => s.trim()) : [];
      const plot = PLOT.test(t);
      if (fn || names.length || plot) out.push({ line: first + i, text, names, fn, plot });
    }
    if (head && !/\bend\s*$/.test(t)) depth++;
    else if (/^\s*end\b/.test(t)) depth = Math.max(0, depth - 1);
  });
  return out;
}
