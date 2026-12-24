// A web page of the open folder in the user's browser (the kit's servePage). Its scripts run in an origin of their own,
// and read the folder's other files only in a hub the user trusts.
import fs from "node:fs";
import type http from "node:http";
import { hubAt } from "./hubs.ts";
import { readStore } from "./store.ts";

/** Whether `dir` is a hub on Paperboat's list of trusted ones, by its id and its real folder: a copy of a trusted hub
 *  isn't one, nor is a hub whose own file can't be read. */
export function trusted(dir: string): boolean {
  try {
    const id = hubAt(dir)?.id,
      at = fs.realpathSync(dir),
      hubs: unknown = readStore("trusted-hubs.json")?.hubs;
    return !!id && Array.isArray(hubs) && hubs.some((h) => h?.id === id && h.path === at);
  } catch {
    return false;
  }
}

/** From here on `res` never says that another origin may read it, whatever is written to it. */
export function keptApart(res: http.ServerResponse) {
  const head = res.writeHead.bind(res) as (status: number, headers?: http.OutgoingHttpHeaders) => http.ServerResponse;
  res.writeHead = ((status: number, headers: http.OutgoingHttpHeaders = {}) =>
    head(
      status,
      Object.fromEntries(Object.entries(headers).filter(([name]) => !/^access-control-/i.test(name))),
    )) as typeof res.writeHead;
}
