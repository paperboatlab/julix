// The window while another folder or hub than its own is open and something here isn't saved (place.ts, App.tsx): it
// keeps that and sends it nowhere. Its own opened again, from here or from any window, and it goes on and saves
// (App.tsx); or the changes are let go and it loads for what is open. The dialog is the kit's; what is open and what
// isn't saved is read here.
import { baseName, OtherPlace as OtherPlaceDialog } from "@paperboatlab/ui/workspace";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api, type Workspace } from "./api.ts";
import { HELP } from "./help.ts";
import { onPlace, openNow } from "./place.ts";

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

  const texts = unsaved();
  const names = [...texts.map((t) => t.path), ...(board ? ["a Board"] : [])];
  return (
    <OtherPlaceDialog
      app="Julix"
      own={own}
      // till the answer names it, by its folder's name
      open={there?.root === root ? there : root ? { kind: own.kind, name: baseName(root) } : null}
      files={names}
      help={HELP["server-gone"]}
      onBack={async () => {
        await api.workIn({ kind: "folder", path: own.root });
        await api.workspace(); // heard from the answer too, whatever the events do
      }}
      onDiscard={discard}
      text={() => {
        if (!texts.length) return null;
        return names.length > 1 ? texts.map((t) => `${t.path}\n${t.text}`).join("\n\n") : texts[0].text;
      }}
    />
  );
}
