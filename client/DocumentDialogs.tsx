// The script's two questions: unsaved changes before one closes (alone, or with its folder or hub), and a change
// on disk from elsewhere while it has unsaved typing (useDraft.ts: useTheirs).
import { HelpScope } from "@paperboatlab/ui";
import { ChangedOnDisk, Unsaved, baseName } from "@paperboatlab/ui/workspace";
import type { RefObject } from "react";
import { HELP } from "./help.ts";
import type { Doc } from "./useDraft.ts";
import type { Closing } from "./useDocument.ts";

export function DocumentDialogs({
  closing,
  onClosing,
  theirs,
  setTheirs,
  held,
  keepMine,
  saveOf,
  discard,
  putDraft,
  fromDisk,
}: {
  /** What closes, and what then, while the question is open. */
  closing: Closing | null;
  /** The question answered or put away. */
  onClosing: () => void;
  /** The text on disk that changed under the typing, and the question kept for later (Not now). */
  theirs: Doc | null;
  setTheirs: (d: Doc | null) => void;
  held: RefObject<Doc | null>;
  /** Keep mine: the typing saved over the disk's text shown. */
  keepMine: (theirs: Doc) => void;
  /** The closing script's typing saved (false, and it shows, when it couldn't be), or let go. */
  saveOf: (path: string) => Promise<boolean>;
  discard: (path: string) => void;
  putDraft: (text: string | null) => void;
  fromDisk: (d: Doc) => void;
}) {
  return (
    <>
      {closing && (
        <HelpScope id={HELP.unsaved}>
          <Unsaved
            name={baseName(closing.path)}
            closing={closing.what}
            onClose={onClosing}
            onSave={() => {
              const { path, run } = closing;
              onClosing();
              saveOf(path).then((ok) => ok && run());
            }}
            onDiscard={() => {
              const { path, run } = closing;
              onClosing();
              discard(path);
              run();
            }}
          />
        </HelpScope>
      )}
      {theirs && (
        <ChangedOnDisk
          help={HELP["changed-on-disk"]}
          name={baseName(theirs.path)}
          onLoad={() => {
            putDraft(null);
            fromDisk(theirs);
            setTheirs(null);
          }}
          onKeep={() => {
            setTheirs(null);
            keepMine(theirs);
          }}
          onNotNow={() => {
            setTheirs(null);
            held.current = theirs;
          }}
        >
          It was changed outside Julix while it has unsaved changes here. Load from disk drops yours; Keep mine saves
          yours over it. Not now saves neither: Julix asks again when you save or run.
        </ChangedOnDisk>
      )}
    </>
  );
}
