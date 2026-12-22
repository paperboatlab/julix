// The folder or hub this page is on, and the one the server has open. Every request names the page's (api.ts), and the
// server refuses one for another than the open one (server/main.ts), so nothing typed or drawn here is read from or
// written into another. A page is on one until it is loaded again: with everything saved it is, at once; with something
// not saved it keeps that and waits for its own to be open again (OtherPlace.tsx).
import { WORKSPACE_HEADER, workspaceTag } from "../shared/workspaceTag.ts";

/** The code of the server's refusal. */
export const OTHER_PLACE = "julix.msg.other-hub";

// by their roots, "" the Start page; undefined: not told yet
let mine: string | undefined, open: string | undefined;
const told = new Set<() => void>();

/** The server has `root` open ("": nothing). */
export function heard(root: string) {
  if (root === open) return;
  open = root;
  for (const f of told) f();
}
/** What GET /api/workspace says is open: the first of these is the page's own. */
export function shows(root: string) {
  mine ??= root;
  heard(root);
}
export const openNow = () => open;
/** The server is on another folder or hub than this page. */
export const isAway = () => mine !== undefined && open !== undefined && open !== mine;
export const onPlace = (f: () => void) => {
  told.add(f);
  return () => void told.delete(f);
};
/** What a request says of where the page is. */
export const placeHeaders = (): Record<string, string> =>
  mine === undefined ? {} : { [WORKSPACE_HEADER]: workspaceTag(mine) };
/** The same for an address that goes without headers (a picture's). */
export const placeQuery = () => (mine === undefined ? "" : `&workspace=${encodeURIComponent(mine)}`);
export const isOtherPlace = (e: unknown) => (e as { id?: string } | null)?.id === OTHER_PLACE;
