// Breakpoints follow their line when lines are added or removed above them, as in every editor: a line left as it was
// goes with its text (also moved up or down), a rewritten one keeps its place among the rewritten ones, and a
// breakpoint whose line was taken away goes with it. Told by the text before and after, so it holds for typing, undo and
// a file read again from the disk alike (in a shared hub, what others typed).
import type { Breakpoint } from "./api.ts";

/** Past this many pairs of lines, the lines between are matched by their place only. */
const MOST = 4_000_000;

/** For each line of `before`, its place in `after` (indexes from 0), or null when it was taken away. */
export function lineMoves(before: string[], after: string[]): (number | null)[] {
  const to = new Array<number | null>(before.length).fill(null);
  let head = 0;
  while (head < before.length && head < after.length && before[head] === after[head]) to[head] = head++;
  let tail = 0;
  while (
    tail < before.length - head &&
    tail < after.length - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    to[before.length - 1 - tail] = after.length - 1 - tail;
    tail++;
  }
  const rows = before.length - head - tail,
    cols = after.length - head - tail;
  // the longest run of lines both have, in their order
  if (rows * cols <= MOST) {
    const most = Array.from({ length: rows + 1 }, () => new Int32Array(cols + 1));
    for (let i = rows - 1; i >= 0; i--)
      for (let j = cols - 1; j >= 0; j--)
        most[i][j] =
          before[head + i] === after[head + j] ? most[i + 1][j + 1] + 1 : Math.max(most[i + 1][j], most[i][j + 1]);
    for (let i = 0, j = 0; i < rows && j < cols; ) {
      if (before[head + i] === after[head + j]) to[head + i++] = head + j++;
      else if (most[i + 1][j] >= most[i][j + 1]) i++;
      else j++;
    }
  }
  const inOrder = to.slice(); // the matches so far keep their order: they bound the stretches between them
  // a line moved (Alt Up, Alt Down): the nearest of the same text still free. A blank line says nothing of which it was
  const taken = new Set(to);
  const free = new Map<string, number[]>();
  for (let j = head; j < after.length - tail; j++)
    if (!taken.has(j) && after[j].trim()) free.set(after[j], [...(free.get(after[j]) ?? []), j]);
  for (let i = head; i < before.length - tail; i++) {
    const same = to[i] === null ? free.get(before[i]) : undefined;
    if (!same?.length) continue;
    const near = same.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a));
    same.splice(same.indexOf(near), 1);
    to[i] = near;
    taken.add(near);
  }
  // the rest were written over (their place among the new lines of their stretch) or taken away (none there)
  for (let i = head, next = head; i < before.length - tail; i++) {
    const kept = inOrder[i];
    if (kept !== null) {
      next = kept + 1;
      continue;
    }
    let end = i;
    while (end < before.length - tail && inOrder[end] === null) end++;
    const until = inOrder[end] ?? after.length - tail;
    const there: number[] = [];
    for (let j = next; j < until; j++) if (!taken.has(j)) there.push(j);
    for (let k = i, n = 0; k < end; k++)
      if (to[k] === null) to[k] = there.length ? there[Math.min(n++, there.length - 1)] : null;
    i = end - 1;
  }
  return to;
}

/** `list` (lines from 1, counted in `before`) on the same lines of `after`; null when none of them moved. Two that come
 *  to one line are one, the first. */
export function followLines(list: Breakpoint[], before: string, after: string): Breakpoint[] | null {
  const to = lineMoves(before.split("\n"), after.split("\n"));
  const next = new Map<number, Breakpoint>();
  for (const b of list) {
    const at = b.line <= to.length ? to[b.line - 1] : b.line - 1; // past the end: nothing says where it went
    if (at !== null && !next.has(at + 1)) next.set(at + 1, at + 1 === b.line ? b : { ...b, line: at + 1 });
  }
  const moved = [...next.values()].sort((a, b) => a.line - b.line);
  return moved.length === list.length && moved.every((b) => list.includes(b)) ? null : moved;
}
