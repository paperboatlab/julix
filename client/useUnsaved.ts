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
  /** Discard changes was pressed: nothing more is saved. */
  letGone: boolean;
  /** A shared hub's page: its one live file. */
  guest?: Guest;
}) {
  const boards = o.boards();
  const names = [
    ...o.unsaved().map((t) => baseName(t.path)),
    ...[...boards.unsaved.keys()].map(baseName), // the server has the change and can't write the file
    ...(boards.unsent() ? ["a Board"] : []), // a change the server hasn't taken: OtherPlace.tsx's words
    ...(o.guest?.unsaved ?? []),
  ];
  useUnsavedFiles(o.letGone ? [] : names, async () => {
    if (o.guest) return o.guest.saveUnsaved();
    o.boards().resume();
    await o.settle();
    // a Board's change on its way, or one the server didn't take: sent again within ten seconds (the kit's useBoards)
    for (let i = 0; i < 120 && o.boards().unsent(); i++) await new Promise((r) => setTimeout(r, 100));
    const why =
      o
        .unsaved()
        .map((t) => o.whyNot(t.path))
        .find(Boolean) ?? o.boards().unsaved.values().next().value;
    if (why) throw new Error(why);
  });
}
