// Where the host's script editor takes a share's live copy (useHostLive.ts puts it in, and takes it out again), so
// that the editor stays the one it is: its caret, its scroll and the next key.
import { Compartment, Facet } from "@codemirror/state";

export const shareSlot = new Compartment();
/** Whether what is typed in an editor goes to a share: it isn't this page's to save then. */
export const toShare = Facet.define<boolean, boolean>({ combine: (values) => values.includes(true) });
