// Writing a response: JSON, a refusal's body, a request's JSON body, and the page's own files (dist/).
import fs from "node:fs";
import type http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BoardError } from "@paperboatlab/ui/boards-server";
import { WriteError } from "@paperboatlab/ui/write-server";
import { say, type MessageId } from "../shared/messages.ts";
import { BOARD_IDS } from "./boards.ts";
import { ControlError } from "./control.ts";
import { FolderError } from "./folder.ts";
import { PackageError } from "./packages.ts";
import { ANSWERED, Reply } from "./routes/context.ts";
import { settings } from "./store.ts";

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
export const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

/** A refusal's body: the words and the catalogue's id, which the page's Learn more opens. */
export const refusal = (s: { id: MessageId; title: string }) => ({ error: s.title, id: s.id });

export function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

/** A route's result as the response: its JSON (200 unless a `Reply` says otherwise), or nothing when the route has
 *  answered itself. */
export function respond(res: http.ServerResponse, out: unknown) {
  if (out === ANSWERED) return;
  return out instanceof Reply ? send(res, out.status, out.body) : send(res, 200, out);
}

/** What a route threw, as its answer. */
export function failed(res: http.ServerResponse, e: unknown, told = (text: string) => text) {
  if (e instanceof FolderError) return send(res, e.status, { error: told(e.message), id: e.id });
  // the kit's refusal of a Board
  if (e instanceof BoardError) return send(res, e.status, { error: told(e.message), id: BOARD_IDS[e.reason] });
  // a save the kit refused or the disk didn't take, in the kit's words: a read-only file, a full disk
  if (e instanceof WriteError)
    return send(res, e.status, {
      error: told(e.message),
      id: say("julix.msg.file-not-written", { error: e.message }).id,
    });
  if (e instanceof ControlError) return send(res, 503, { error: told(e.message), id: e.id });
  if (e instanceof PackageError) return send(res, 422, { error: told(e.message), id: e.id });
  console.error(e);
  return send(res, 500, { error: told(String((e as Error).message ?? e)) });
}

/** A request's JSON body: an object ({} when empty). A request is taken only as `application/json`: any other type, a
 *  body over `limit` characters or one that isn't JSON is a refusal. */
// biome-ignore lint/suspicious/noExplicitAny: a body is JSON the route reads as its own type
export function json(req: http.IncomingMessage, limit = 32 << 20): Promise<any> {
  return new Promise((resolve, reject) => {
    if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json")
      return reject(new FolderError(say("julix.msg.bad-request", { why: "the type must be application/json" }), 415));
    let s = "";
    req.setEncoding("utf8");
    req.on("data", (d) => {
      s += d;
      if (s.length > limit) {
        reject(new FolderError(say("julix.msg.bad-request", { why: "too large" }), 413));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        const v = s ? JSON.parse(s) : {};
        resolve(v && typeof v === "object" ? v : {});
      } catch {
        reject(new FolderError(say("julix.msg.bad-request", { why: "bad JSON" })));
      }
    });
    req.on("error", reject);
  });
}

/** The page's files (dist/). The bundle's are named by their content's hash (scripts/build.ts): the browser keeps
 *  them; index.html and the docs (dist/docs, whose names an update doesn't change) it asks again each time, and the
 *  mark's frames after an hour (an ETag answers 304 when they're the same). A file that isn't there is a 404, never the
 *  page. */
export function file(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  p: string,
  mode: "desktop" | "shared" = "desktop",
) {
  const rel = p === "/" ? "index.html" : decodeURIComponent(p).replace(/^\/+/, "");
  const abs = path.resolve(DIST, rel);
  let st: fs.Stats | undefined;
  try {
    st = abs.startsWith(DIST + path.sep) ? fs.statSync(abs) : undefined;
  } catch {
    /* no such file */
  }
  if (!st?.isFile()) return send(res, 404, refusal(say("julix.msg.file-not-found", { path: rel })));
  // the page's first frame in the user's theme (a picked light or dark; system: the browser's own), before its script
  if (rel === "index.html") {
    const html = fs.readFileSync(abs, "utf8");
    res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" });
    // A shared page loads the same bundle without reading the host's preferences.
    if (mode === "shared") return res.end(html.replace(/<html\b/, "<html data-shared"));
    const t = settings().theme;
    return res.end(t === "light" || t === "dark" ? html.replace(/<html\b/, `<html data-theme="${t}"`) : html);
  }
  const etag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  const hashed = /-[A-Z0-9]{8}\.\w+(\.map)?$/.test(rel);
  const head = {
    "content-type": TYPES[path.extname(abs)] ?? "application/octet-stream",
    etag,
    "cache-control": hashed
      ? "public, max-age=31536000, immutable"
      : rel === "index.html" || rel.startsWith("docs/")
        ? "no-cache"
        : "max-age=3600",
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, head);
    return res.end();
  }
  res.writeHead(200, head);
  fs.createReadStream(abs).pipe(res);
}
