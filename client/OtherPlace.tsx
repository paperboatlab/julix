// The window while another folder or hub than its own is open and something here isn't saved (place.ts, App.tsx): it
// keeps that and sends it nowhere. Its own opened again, from here or from any window, and it goes on and saves
// (App.tsx); or the changes are let go and it loads for what is open.
import { Dialog, Key } from "@paperboatlab/ui";
import { baseName } from "@paperboatlab/ui/workspace";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api, type Workspace } from "./api.ts";
import { HELP } from "./help.ts";
import { onPlace, openNow } from "./place.ts";

const listed = new Intl.ListFormat("en-GB");

export function OtherPlace({
  own,
  unsaved,
  board,
  discard,
}: {
  /** The folder or hub the window is on. */
  own: Workspace;
  /** The scripts with typing not yet in their files, the shown one's first. */
  unsaved: () => { path: string; text: string }[];
  /** A Board has a change not yet in its file. */
  board: boolean;
  /** The changes let go, and the window loaded for what is open. */
  discard: () => void;
}) {
  const root = useSyncExternalStore(onPlace, openNow) ?? "";
  // what is open, by its name: asked, and asked again as well as heard, since an event can be missed
  const [there, setThere] = useState<Workspace | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: asked at once again as another is opened
  useEffect(() => {
    const ask = () =>
      void api.workspace().then(
        (v) => setThere(v.workspace),
        () => {},
      );
    ask();
    const t = setInterval(ask, 2000);
    return () => clearInterval(t);
  }, [root]);
  // why its own could not be opened again
  const [why, setWhy] = useState<string | null>(null);
  const [going, setGoing] = useState(false);
  const [copied, setCopied] = useState(false);
  const goBack = async () => {
    setGoing(true);
    setWhy(null);
    try {
      await api.workIn({ kind: "folder", path: own.root });
      await api.workspace(); // heard from the answer too, whatever the events do
    } catch (e) {
      setWhy(String((e as Error).message ?? e));
    }
    setGoing(false);
  };

  const texts = unsaved();
  const names = [...texts.map((t) => t.path), ...(board ? ["a Board"] : [])];
  const several = names.length > 1;
  const one = texts.length ? baseName(texts[0].path) : "a Board";
  const what = several ? ` to ${listed.format(names)}` : "";
  // till the answer names it, by its folder's name
  const other = there?.root === root ? there : root ? { kind: own.kind, name: baseName(root) } : null;
  const copy = () =>
    navigator.clipboard
      .writeText(several ? texts.map((t) => `${t.path}\n${t.text}`).join("\n\n") : (texts[0]?.text ?? ""))
      .then(
        () => setCopied(true),
        () => setCopied(false),
      );
  return (
    <Dialog
      help={HELP["server-gone"]}
      className="other-place"
      title={`Your changes to ${several ? `${names.length} files` : one} aren't saved`}
      wait
      // on the words, not on a key: it opens as someone types, and Enter or Space must do nothing
      focus="p"
      onClose={() => {}}
      actions={
        <>
          {why !== null && texts.length > 0 && <Key onClick={() => void copy()}>{copied ? "Copied" : "Copy"}</Key>}
          <Key onClick={discard}>Discard changes</Key>
          <Key kind="primary" disabled={going} onClick={() => void goBack()}>
            {other ? `Go back to ${own.name}` : `Open ${own.name}`}
          </Key>
        </>
      }
    >
      <p tabIndex={-1}>
        {other
          ? `Another Julix window opened the ${other.kind} ${other.name}, and all Julix windows share one ${other.kind}. To save your changes${what}, go back to ${own.name}.`
          : `Another Julix window closed the ${own.kind} ${own.name}. To save your changes${what}, open it again.`}
      </p>
      {why !== null && <p role="alert">{why}</p>}
    </Dialog>
  );
}
