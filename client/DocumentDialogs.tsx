// The open script's two questions: unsaved changes before it closes (alone, or with its folder or hub), and a change
// on disk from elsewhere while it has unsaved typing (useDraft.ts: useTheirs).
import { Dialog, HelpScope, Key } from "@paperboatlab/ui";
import { Unsaved, baseName } from "@paperboatlab/ui/workspace";
import type { RefObject } from "react";
import { HELP } from "./help.ts";
import type { Doc } from "./useDraft.ts";

export function DocumentDialogs({
  current,
  closing,
  onClosing,
  theirs,
  setTheirs,
  held,
  save,
  putDraft,
  fromDisk,
  draftRef,
  text,
}: {
  current: string | null;
  /** What closes, and what then, while the question is open. */
  closing: { what?: string; then: () => void } | null;
  /** The question answered or put away. */
  onClosing: () => void;
  /** The text on disk that changed under the typing, and the question kept for later (Not now). */
  theirs: Doc | null;
  setTheirs: (d: Doc | null) => void;
  held: RefObject<Doc | null>;
  save: (path: string, text: string, over?: boolean) => Promise<boolean>;
  putDraft: (text: string | null) => void;
  fromDisk: (d: Doc) => void;
  draftRef: RefObject<string | null>;
  /** The script's text now: what is typed, else what is on disk. */
  text: () => string;
}) {
  return (
    <>
      {closing && current && (
        <HelpScope id={HELP.unsaved}>
          <Unsaved
            name={baseName(current)}
            closing={closing.what}
            onClose={onClosing}
            onSave={() => {
              const then = closing.then;
              onClosing();
              save(current, text()).then((ok) => ok && then());
            }}
            onDiscard={() => {
              const then = closing.then;
              onClosing();
              putDraft(null);
              then();
            }}
          />
        </HelpScope>
      )}
      {theirs && (
        <Dialog
          help={HELP["changed-on-disk"]}
          title={`${baseName(theirs.path)} changed on disk`}
          wait
          onClose={() => {
            setTheirs(null);
            held.current = theirs;
          }}
          actions={
            <>
              <Key
                onClick={() => {
                  putDraft(null);
                  fromDisk(theirs);
                  setTheirs(null);
                }}
              >
                Load from disk
              </Key>
              <Key
                onClick={() => {
                  const t = draftRef.current;
                  setTheirs(null);
                  if (current && t !== null) save(current, t, true);
                }}
              >
                Keep mine
              </Key>
              {/* focused, not the kit's first key: it opens as someone types, and Enter or Space must lose nothing */}
              <Key
                shortcut="Esc"
                autoFocus
                onClick={() => {
                  setTheirs(null);
                  held.current = theirs;
                }}
              >
                Not now
              </Key>
            </>
          }
        >
          <p>
            It was changed outside Julix while it has unsaved changes here. Load from disk drops yours; Keep mine saves
            yours over it. Not now saves neither: Julix asks again when you save or run.
          </p>
        </Dialog>
      )}
    </>
  );
}
