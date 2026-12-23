import { useEffect, useMemo, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { Transaction } from "@codemirror/state";
import { scriptHistory, type FormattedSession } from "./scriptHistory.ts";
import { peerLayer, type Person } from "./peers.ts";
import type { Connection } from "./live.ts";
import { noteEdits, NoteSession } from "./noteLive.ts";
export function useScriptLink(connection?: Connection, setPeople?: (p: Person[]) => void) {
  const session = connection?.session as FormattedSession | NoteSession | undefined;
  useEffect(() => () => setPeople?.([]), [setPeople]);
  const presence = useMemo(
    () =>
      connection && "socket" in connection && setPeople
        ? peerLayer(connection.session as FormattedSession, connection.socket, setPeople)
        : [],
    [connection, setPeople],
  );
  const view = useRef<EditorView | null>(null);
  const [generation, reset] = useState(0);

  const extra = useMemo(
    () => (!session ? [] : session instanceof NoteSession ? noteEdits(session) : scriptHistory(session)),
    [session],
  );
  useEffect(
    () =>
      session?.watch(() => {
        const v = view.current,
          delta = session.state.delta;
        if (
          !v ||
          !delta ||
          delta.length !== v.state.doc.length ||
          !delta.apply(v.state.doc).eq(session.state.editor.doc)
        ) {
          reset((n) => n + 1);
          return;
        }
        try {
          v.dispatch({
            changes: delta,
            filter: false,
            annotations: [Transaction.remote.of(true), Transaction.addToHistory.of(false)],
          });
        } catch {
          // A failed view update must not leave the previous text labelled Saved.
          reset((n) => n + 1);
        }
      }),
    [session],
  );
  const extensions = useMemo(() => [presence, extra], [presence, extra]);
  return { view, generation, extensions, session };
}
