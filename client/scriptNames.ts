// The packages a script names in its `using` and `import`, read from the editor's syntax tree: the Julia grammar
// (@paperboatlab/ui) gives a flat row of tokens, so a comment or a string is never taken for code. Whether each is a
// package, and whether it is installed, is the server's to say (server/needs.ts).

type Tree = { iterate(spec: { enter(node: { name: string; from: number; to: number }): void }): void };

const NAME = /^[\p{L}_][\p{L}\p{N}_!]*$/u;

/** The first name of each path of each `using` and `import` of `text`: `A` of `using A.B`, `using A: x` and
 *  `import A.B as C`. A relative one (`.Local`, `..M`) names no package. */
export function packagesNamed(tree: Tree, text: string): string[] {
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
