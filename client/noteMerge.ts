// The merge a shared page's note does (noteLive.ts): what others wrote into what is typed here.
import { ChangeSet, Text } from "@codemirror/state";
import { diff, type Hunk } from "@paperboatlab/collab/core";
import { whole } from "@paperboatlab/collab/text";

/** What to change in `mine` for it to have what `theirs` did to `base`; a change both made is taken once. */
export function incoming(base: string, mine: string, theirs: string): ChangeSet {
  const from = base.split(""),
    doc = Text.of(base.split("\n"));
  const ours = diff(from, mine.split(""));
  const both = (t: Hunk<string>) =>
    ours.some((o) => o.from === t.from && o.to === t.to && o.with.join("") === t.with.join(""));
  const set = (hunks: Hunk<string>[]) =>
    whole(
      ChangeSet.of(
        hunks.map((h) => ({ from: h.from, to: h.to, insert: h.with.join("") })),
        base.length,
      ),
      doc,
    );
  // theirs was written first: where both typed at one spot, theirs comes before
  return set(diff(from, theirs.split("")).filter((t) => !both(t))).map(set(ours), true);
}
