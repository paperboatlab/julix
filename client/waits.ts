// The words for a folder where Julia waits for a person's first run (server/autostart.ts).
import type { Waits } from "../shared/types.ts";

const changed = (w: Waits) => `Packages changed: ${w.changed.join(", ")}`;

/** In the run notch, where "starting" stands. */
export const waitsShort = (w: Waits) => (w.changed.length ? changed(w) : "starts with your first run");

/** In the empty console. */
export const waitsLine = (w: Waits) =>
  `Julia starts with your first run: F5 runs the open script, or type below.${w.changed.length ? ` ${changed(w)}.` : ""}`;
