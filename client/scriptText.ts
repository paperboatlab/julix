import { fileText, reloadText } from "@paperboatlab/ui/editor";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

const BOM = "\ufeff";
/** A file's text without its byte order mark, which would stand in the editor as a character of the first line. The
 *  kit's editor keeps the file's own line endings. */
export const editorText = (text: string) => (text.startsWith(BOM) ? text.slice(1) : text);

/** What the editor holds as its file has it: the line endings, and the byte order mark of `was`, the file's text. */
export const scriptText = (state: EditorState, was: string) => (was.startsWith(BOM) ? BOM : "") + fileText(state);

export const reloadScript = (view: EditorView, text: string) => reloadText(view, editorText(text));
