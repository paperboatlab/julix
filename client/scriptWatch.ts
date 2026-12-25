// What the line of missing packages (useScriptNeeds.tsx) needs of the script's editor: word that the caret left its
// line or that the text was changed from outside, and the caret's line kept where it is on screen when something over
// the editor comes or goes.
import { type EditorState, StateField, Transaction } from "@codemirror/state";
import { EditorView, ViewPlugin } from "@codemirror/view";

type Heard = (view: EditorView) => void;
const listeners = new Set<Heard>();
const outside = new Set<Heard>();
const add = (to: Set<Heard>, f: Heard) => {
  to.add(f);
  return () => void to.delete(f);
};

/** Calls `left` after the caret went to another line, or lines came or went. Returns how to stop. */
export const onCaretLine = (left: Heard) => add(listeners, left);

/** Calls `changed` after the text was changed from outside: read from disk again, or by somebody else in a shared hub.
 *  Returns how to stop. */
export const onOutsideChange = (changed: Heard) => add(outside, changed);

const lineOf = (s: EditorState) => s.doc.lineAt(s.selection.main.head).number;

/** Read from disk again, or somebody else's in a shared hub. */
const fromOutside = (t: Transaction) => t.isUserEvent("reload") || !!t.annotation(Transaction.remote);

/** Where the text was last typed here, however it has moved since. */
const typed = StateField.define<number | null>({
  create: () => null,
  update(at, t) {
    if (!t.docChanged) return at;
    if (fromOutside(t)) return at === null ? null : t.changes.mapPos(at);
    let end = at;
    t.changes.iterChangedRanges((_from, _to, _fromNow, toNow) => {
      end = toNow;
    });
    return end;
  },
});

/** The line that was last typed in, from 1; 0 if none was. */
export const typedLine = (s: EditorState) => {
  const at = s.field(typed, false);
  return at == null ? 0 : s.doc.lineAt(at).number;
};

const moves = EditorView.updateListener.of((u) => {
  if (u.transactions.some((t) => t.docChanged && fromOutside(t))) for (const changed of outside) changed(u.view);
  if (!u.docChanged && !u.selectionSet) return;
  if (lineOf(u.startState) === lineOf(u.state) && u.startState.doc.lines === u.state.doc.lines) return;
  for (const left of listeners) left(u.view);
});

/** When the editor moves down or up because something over it came or went, the script scrolls by as much, so the
 *  caret's line stays where it is on screen: as far as it can without hiding that line or leaving a blank over the
 *  script. */
const steady = ViewPlugin.fromClass(
  class {
    private view: EditorView;
    private seen: ResizeObserver;
    private top: number | null = null;
    private height = 0;
    /** Room under a script that ends before it can scroll far enough. */
    private room: HTMLElement | null = null;

    constructor(view: EditorView) {
      this.view = view;
      this.seen = new ResizeObserver(() => this.keep());
      this.seen.observe(view.dom);
    }

    private keep() {
      const scroller = this.view.scrollDOM;
      const { top } = this.view.dom.getBoundingClientRect();
      const height = scroller.clientHeight;
      if (!height) {
        this.top = null; // hidden: nothing to go by when it shows again
        return;
      }
      const was = this.top;
      const wasHigh = this.height;
      this.top = top;
      this.height = height;
      if (was === null || top === was) return;
      const { head } = this.view.state.selection.main;
      const caret = this.view.coordsAtPos(head);
      if (!caret) return;
      // the caret's place in the editor, which moved with it
      const at = caret.top - scroller.getBoundingClientRect().top;
      if (at < 0 || at > wasHigh) return; // its line wasn't on screen
      // no further than leaves over the caret's line the little room the first line has
      const free = Math.max(0, this.view.lineBlockAt(head).top - scroller.scrollTop);
      const to = scroller.scrollTop + (top > was ? Math.min(top - was, free) : top - was);
      if (to > scroller.scrollHeight - height) {
        if (!this.room) {
          this.room = scroller.appendChild(document.createElement("div"));
          this.room.style.cssText = "position:absolute;left:0;width:1px;height:1px;pointer-events:none";
        }
        this.room.style.top = `${to + height - 1}px`;
      }
      scroller.scrollTop = to;
      if (this.room && scroller.scrollTop + height <= this.view.contentDOM.offsetHeight) {
        this.room.remove();
        this.room = null;
      }
    }

    destroy() {
      this.seen.disconnect();
      this.room?.remove();
    }
  },
);

export const scriptWatch = [typed, moves, steady];
