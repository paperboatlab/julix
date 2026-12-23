import { useEffect, useMemo, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { fileTextHistory, followView, type FileTextSession } from "@paperboatlab/collab/client";
import { peerLayer, type Person } from "@paperboatlab/ui/editor/peers";
import type { Connection } from "./live.ts";
import { noteEdits, NoteSession } from "./noteLive.ts";
export function useScriptLink(connection?: Connection, setPeople?: (p: Person[]) => void) {
  const session = connection?.session as FileTextSession | NoteSession | undefined;
  useEffect(() => () => setPeople?.([]), [setPeople]);
  const presence = useMemo(
    () =>
      connection && "socket" in connection && setPeople
        ? peerLayer(connection.session as FileTextSession, connection.socket, setPeople)
        : [],
    [connection, setPeople],
  );
  const view = useRef<EditorView | null>(null);
  const [generation, reset] = useState(0);

  const extra = useMemo(
    () => (!session ? [] : session instanceof NoteSession ? noteEdits(session) : fileTextHistory(session)),
    [session],
  );
  // what others change goes into the editor, which tells first of a caret or a letter it hasn't told of yet
  useEffect(
    () =>
      session &&
      followView(
        session,
        () => view.current,
        () => reset((n) => n + 1),
      ),
    [session],
  );
  const extensions = useMemo(() => [presence, extra], [presence, extra]);
  return { view, generation, extensions, session };
}
