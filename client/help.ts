// Julix's help ids and its way into the docs (paperboat-ui docs/export.md): every panel, page and dialog has a stable
// id; F1 with the focus in one opens its page in the docs' Interface reference, and a message's Learn more its entry in
// Messages. Both open the kit's docs window on the docs this build made of docs/ (dist/docs, scripts/build.ts), so they
// are this version's and need no connection.
// `npm run docs:export` writes INTERFACE and the catalogue (shared/messages.ts) to docs/export/help-ids.json.
import { appDocs, type GuidePage, guideItems } from "@paperboatlab/ui";
import type { HelpEntry } from "@paperboatlab/ui/export";
import { MESSAGES } from "../shared/messages.ts";

/** The app's name in the docs' URLs. */
export const APP = "julix";

/** Every panel, page and dialog, by its help id, in window order: the Start page, then the window left to right and
 *  top to bottom, then the dialogs. `HELP.<name>` is what the page uses. */
export const INTERFACE = [
  { id: "julix.page.start", kind: "page", title: "Start" },
  { id: "julix.panel.files", kind: "panel", title: "Files" },
  { id: "julix.panel.script", kind: "panel", title: "Script" },
  { id: "julix.panel.figure", kind: "panel", title: "Figure" },
  { id: "julix.panel.board", kind: "panel", title: "Board" },
  { id: "julix.panel.run-notch", kind: "panel", title: "Run controls" },
  { id: "julix.panel.console", kind: "panel", title: "REPL" },
  { id: "julix.panel.workspace", kind: "panel", title: "Workspace" },
  { id: "julix.dialog.search", kind: "dialog", title: "Search (Ctrl K)" },
  { id: "julix.dialog.settings", kind: "dialog", title: "Settings" },
  { id: "julix.dialog.help", kind: "dialog", title: "Help" },
  { id: "julix.dialog.about", kind: "dialog", title: "About Julix" },
  { id: "julix.dialog.server-gone", kind: "dialog", title: "Julix stopped" },
  { id: "julix.dialog.access-ended", kind: "dialog", title: "Access ended" },
  { id: "julix.dialog.new-script", kind: "dialog", title: "New script" },
  { id: "julix.dialog.new-folder", kind: "dialog", title: "New folder" },
  { id: "julix.dialog.rename", kind: "dialog", title: "Rename" },
  { id: "julix.dialog.move-folder", kind: "dialog", title: "Move a large folder" },
  { id: "julix.dialog.trash", kind: "dialog", title: "Trash" },
  { id: "julix.dialog.unsaved", kind: "dialog", title: "Save changes?" },
  { id: "julix.dialog.changed-on-disk", kind: "dialog", title: "Changed on disk" },
  { id: "julix.dialog.open-file", kind: "dialog", title: "Open a file" },
  { id: "julix.dialog.open-from-hub", kind: "dialog", title: "Open from the hub" },
  { id: "julix.dialog.save-to-hub", kind: "dialog", title: "Save as, in the hub" },
  { id: "julix.dialog.typed-path", kind: "dialog", title: "Type a path" },
  { id: "julix.dialog.app-switcher", kind: "dialog", title: "Switch app" },
  { id: "julix.dialog.example-offer", kind: "dialog", title: "Open an example of a package you don't have" },
  { id: "julix.dialog.make-package", kind: "dialog", title: "Make a package from these" },
  { id: "julix.dialog.breakpoint-condition", kind: "dialog", title: "Breakpoint condition" },
  { id: "julix.dialog.save-figure", kind: "dialog", title: "Save the figure" },
] as const satisfies readonly HelpEntry[];

/** F1 in the script's text and in the console line stays Julia's docs (Help): both ask Julia, not Julix's docs. */
export const keepsF1 = (el: Element) => !!el.closest(".cm-editor, .cin");

/** The ids by name (`HELP.files`), a catalogue message as a toast with Learn more (`failed` for what went wrong: the
 *  first line of its words, and Details for all of them), F1 and the docs window (`docsWindow`, `openDocs`): the kit's
 *  appDocs, from Julix's ids and messages. `docsAt` and `docsUrl` name a message's page by its address on the docs site,
 *  at the server's version (`setDocsVersion`: a release's own, else "next"), which Learn more reads the id from. */
const docs = appDocs({ app: APP, ids: INTERFACE, messages: MESSAGES, keep: keepsF1 });
export const { HELP, docsAt, docsUrl, setVersion: setDocsVersion, toast, failed, f1, openDocs, docsWindow } = docs;

declare const __GUIDE__: GuidePage[]; // scripts/build.ts: the pages in docs/
/** Ctrl K's rows for the guide's pages. */
export const GUIDE_ITEMS = guideItems(typeof __GUIDE__ === "object" ? __GUIDE__ : [], docs.openPage);
