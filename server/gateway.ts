// Loaded by the hub gateway only. Never start the desktop API for a shared hub.
import { once } from "node:events";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { Control } from "./control.ts";
import { Examples } from "./examples.ts";
import { Folder } from "./folder.ts";
import { hubAt } from "./hubs.ts";
import { type Access, scripts, serveShared } from "./shared.ts";

/** Says to `paperboat share` that this Julix takes no list of scripts: it shares the hub. */
export const sharesTheHub = true;

/** The hub `root` for the people who sign in: all of it to edit, and Julia when `grant.execute`. */
export async function mountShared(
  root: string,
  grant: { execute: boolean },
  authenticate: (request: IncomingMessage) => (Omit<Access, "execute"> & { actor: string }) | undefined,
) {
  // a Paperboat that still grants a list of scripts would be giving the whole hub without knowing it
  if ("files" in grant) throw new Error("Update Paperboat to share Julix.");
  hubAt(root); // a hub whose own file can't be read now is not mounted: HubUnreadable names it and why
  const examples = new Examples(undefined, { folder: root, id: process.env.PAPERBOAT_EXAMPLE });
  await examples.ready;
  const folder = new Folder(root, { hub: true, locked: (p) => examples.locked(p) });
  if (folder.root !== root) throw new Error("Invalid Julix workspace");
  const control = grant.execute === true ? new Control() : undefined;
  const backend = serveShared(
    folder,
    (req) => {
      const person = authenticate(req);
      return person && { ...person, execute: !!control };
    },
    control,
  );
  await once(backend.server, "listening");
  let listed: { at: number; scripts: string[] } | undefined;
  return {
    port: (backend.server.address() as AddressInfo).port,
    /** The hub's scripts, for the other apps' pages: they open these in Julix. Read again after a few seconds, as
     *  people make and remove them. */
    scripts() {
      if (!listed || Date.now() - listed.at > 3000) listed = { at: Date.now(), scripts: scripts(folder) };
      return listed.scripts;
    },
    close() {
      backend.close();
      control?.close();
    },
  };
}
