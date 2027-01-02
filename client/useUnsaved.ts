// What closing the window would lose, said once for the whole page (the kit's useUnsavedFiles): the browser's "Leave
// site?", and in a Paperboat window the Launcher's question, which names the files and offers Save.
import { baseName, useUnsavedFiles } from "@paperboatlab/ui/workspace";
import type { Boards } from "./board/useBoards.ts";
import type { Guest } from "./guest.tsx";

export function useUnsaved(o: {
  /** The scripts with typing not yet in their files, and why the last save of one didn't write it. */
  unsaved: () => { path: string }[];
  whyNot: (path: string) => string | undefined;
  /** Saves them all, showing one that can't be. */
  settle: () => Promise<unknown>;
  boards: () => Boards;
  /** Nothing more is saved, and leaving the page asks nothing: Discard changes, or a folder left after its question. */
  letGone: boolean;
  /** A shared hub's page: its one live file. */
  guest?: Guest;
  /** Whether a run or calculation is in progress (closing the last window stops it). */
  running?: boolean;
}) {
  const names = [...o.unsaved().map((t) => baseName(t.path)), ...o.boards().unsavedNames, ...(o.guest?.unsaved ?? [])];
  const save = async () => {
    if (o.guest) return o.guest.saveUnsaved();
    // the Boards are saved beside the scripts, and a script's reason is said before a Board's
    const boards = o.boards().save();
    boards.catch(() => {});
    await o.settle();
    const why = o
      .unsaved()
      .map((t) => o.whyNot(t.path))
      .find(Boolean);
    if (why) throw new Error(why);
    await boards;
  };
  useUnsavedFiles(o.letGone ? [] : names, save, o.running && !o.letGone);
  /** What the page's own question names, saves or drops, the same as the window's. */
  return { files: names, paths: () => o.unsaved().map((t) => t.path), save };
}
