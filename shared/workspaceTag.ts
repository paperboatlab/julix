// A page is on one folder or hub: what it asks of it names it, so a server that has opened another refuses
// (server/main.ts) and nothing of one is read or written in another. "" is the Start page.
export const WORKSPACE_HEADER = "x-julix-workspace";
/** A folder or hub as a request names it: its root. */
export const workspaceTag = (root: string) => encodeURIComponent(root);
