// Loaded by the hub gateway only. Never start the desktop API for a shared hub.
import { once } from "node:events";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { Control } from "./control.ts";
import { Examples } from "./examples.ts";
import { Folder } from "./folder.ts";
import { hubAt } from "./hubs.ts";
import { packageDirs } from "./liveDocument.ts";
import { type Access, serveShared } from "./shared.ts";

/** Says to `paperboat share` that this Julix takes no list of scripts: it shares the hub. */
export const sharesTheHub = true;

/** The hub `root` for the people who sign in: all of it to edit, and Julia when `grant.execute`. `grant.home` is the
 *  share's own folder: what their runs leave is kept there, not among the host's. */
export async function mountShared(
  root: string,
  grant: { execute: boolean; home?: string },
  authenticate: (request: IncomingMessage) => (Omit<Access, "execute"> & { actor: string }) | undefined,
) {
  // a Paperboat that still grants a list of scripts would be giving the whole hub without knowing it
  // one with no folder of the share's own would leave its people's runs among the host's
  if ("files" in grant || (grant.execute && !grant.home)) throw new Error("Update Paperboat to share Julix.");
  hubAt(root); // a hub whose own file can't be read now is not mounted: HubUnreadable names it and why
  const examples = new Examples(undefined, { folder: root, id: process.env.PAPERBOAT_EXAMPLE });
  await examples.ready;
  const folder = new Folder(root, { hub: true, locked: (p) => examples.locked(p) });
  if (folder.root !== root) throw new Error("Invalid Julix workspace");
  packageDirs(root); // read once while the hub is known to be whole: the list to keep if it can't be read later
  const control = grant.execute === true ? new Control() : undefined;
  const backend = serveShared(
    folder,
    (req) => {
      const person = authenticate(req);
      return person && { ...person, execute: !!control };
    },
    control,
    grant.home,
  );
  await once(backend.server, "listening");
  await backend.hub.list(); // so the other apps' pages know the hub's scripts from the first
  return {
    port: (backend.server.address() as AddressInfo).port,
    /** The hub's scripts, for the other apps' pages: they open these in Julix. */
    scripts: backend.hub.scripts,
    close() {
      backend.close();
      control?.close();
    },
  };
}
