import assert from "node:assert/strict";
import { test } from "node:test";
import { Text } from "@codemirror/state";
import { incoming } from "../client/noteMerge.ts";

const merged = (base: string, mine: string, theirs: string) =>
  incoming(base, mine, theirs)
    .apply(Text.of(mine.split("\n")))
    .toString();

test("what two people typed into one note both stay, and a change both have is taken once", () => {
  const base = "# Plan\n\nfirst\n\nsecond\n";
  assert.equal(
    merged(base, "# Plan\n\nfirst of mine\n\nsecond\n", "# Plan\n\nfirst\n\nsecond of theirs\n"),
    "# Plan\n\nfirst of mine\n\nsecond of theirs\n",
  );
  // one line, two ends
  assert.equal(merged("a line\n", "my a line\n", "a line of theirs\n"), "my a line of theirs\n");
  // both typed at one spot: theirs, written first, comes first
  assert.equal(merged("x\n", "x mine\n", "x theirs\n"), "x theirs mine\n");
  // mine was written and its answer lost, then theirs on top of it: it is not doubled
  assert.equal(merged("one\n\ntwo\n", "one!\n\ntwo\n", "one!\n\ntwo?\n"), "one!\n\ntwo?\n");
  // theirs took out the line I am typing in: what I typed stays
  assert.match(merged("keep\ndrop\nkeep\n", "keep\ndrop it\nkeep\n", "keep\nkeep\n"), / it/);
  // mine took out an emoji that theirs changed: the two share a half, and none of it is left alone
  assert.equal(merged("a 😀 b\n", "a  b\n", "a 😁 b\n"), "a 😁 b\n");
});
