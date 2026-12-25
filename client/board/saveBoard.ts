// Save board as… (the Board's ⋯, julix#224 stage 8): every card fixed as it shows now, live or pinned, as a results .pbr
// (boardResults.ts) where the system's dialog says (the kit's usePickSave): in the folder opened, or for an example its
// documents folder. Julix's server has Paperboat's results service write it (server/boardFile.ts). In a shared hub the
// file goes into the hub, under the name typed: a path of the computer is the host's.
import type { Ask, useToasts } from "@paperboatlab/ui";
import { baseName, type PickSave, shell, tilde } from "@paperboatlab/ui/workspace";
import type { BoardCard, BoardFile, Pinned } from "../../shared/boards.ts";
import { FIGURE } from "../../shared/types.ts";
import { api, type Figure, guestMode, rawFile, type Variable, type Workspace } from "../api.ts";
import { saveFolder } from "../figure/save.ts";
import { HELP, toast } from "../help.ts";
import { boardResults, type Shown } from "./boardResults.ts";
import { figureOf, pinFits, pinGone, variablePin } from "./model.ts";

type Toasts = ReturnType<typeof useToasts>;

/** Bytes as base64. */
function base64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** A file's text: a shared hub's page reads it through Malachite. */
async function textOf(p: string): Promise<string> {
  if (!guestMode) return (await api.file(p)).text;
  const r = await fetch(rawFile(p));
  if (!r.ok) throw new Error(`${p} can't be read (${r.status})`);
  return r.text();
}

/** Figure n of a run as a pinned card keeps it: a JulixPlot figure's JSON, or any other's picture. */
async function figureNow(f: Figure): Promise<Pinned> {
  const r = await fetch(api.figure(f));
  if (!r.ok) throw new Error(`the figure's file can't be read (${r.status})`);
  const kept = { kind: "figure" as const, run: f.run, n: f.n, source: f.source, time: f.time, mime: f.mime };
  if (f.mime === FIGURE) return { ...kept, scene: await r.json() };
  return { ...kept, picture: base64(new Uint8Array(await r.arrayBuffer())) };
}

/** What a card shows now: what its pin keeps, else its variable or figure of the latest run, else why nothing. */
export async function shownNow(
  c: BoardCard,
  o: {
    file: string;
    hub?: boolean;
    figures: readonly Figure[];
    variables: ReadonlyMap<string, Variable>;
    pinned: (c: BoardCard) => Promise<Pinned | null>;
    lastRun?: string;
  },
): Promise<Shown> {
  try {
    if (c.pinned) {
      const pin = await o.pinned(c);
      return pinFits(c, pin) ? pin : { why: pinGone(c, o.file, o.hub) };
    }
    if (c.kind === "variable") {
      const v = o.variables.get(c.name ?? "");
      if (!v) return { why: `${c.name} is gone` };
      const values = await api.values(v.name, true).catch(() => null);
      if (v.series && values?.kind !== "series") return { why: `Could not read the samples of ${v.name}.` };
      return variablePin(v, values, o.lastRun ?? new Date().toISOString());
    }
    const of = figureOf(c, o.figures);
    return "why" in of ? of : await figureNow(of.figure);
  } catch (e) {
    return { why: String((e as Error).message ?? e) };
  }
}

/** What App gives a save: where the dialog opens, the versions the file names, the dialog, the notes. */
export type SaveContext = {
  ws: Workspace | null;
  /** The documents folder, where an example's Board goes. */
  documents: string | undefined;
  home: string | undefined;
  /** Julix's version, for the file's origin. */
  version?: string;
  /** Where to save: the system's dialog, or a typed path (the kit's `usePickSave`). */
  pickSave: (o: PickSave) => Promise<string | null>;
  /** Asks before a file there is replaced (the typed path's: the system's dialog asks itself). */
  ask: (a: Ask) => void;
  /** In a shared hub: a file was made, its Files are listed again. */
  saved?: () => unknown;
  show: Toasts["show"];
  fail: Toasts["fail"];
};

export async function saveBoard(
  shown: BoardFile,
  {
    ws,
    documents,
    home,
    version,
    figures,
    variables,
    pinned,
    lastRun,
    pickSave,
    ask,
    saved,
    show,
    fail,
    name,
  }: SaveContext & {
    figures: readonly Figure[];
    variables: ReadonlyMap<string, Variable>;
    /** A pinned card's copy (the Boards' `pins.load`). */
    pinned: (c: BoardCard) => Promise<Pinned | null>;
    /** When the latest run started: the run a live variable shows. */
    lastRun?: string;
    /** The file suggested, without .pbr (default: the Board's file's name). */
    name?: string;
  },
) {
  try {
    const { board, file } = shown;
    const dir = saveFolder(ws, documents ?? (home ? `${home}/Documents` : ""));
    const title = "Save the Board as results";
    const chosen = guestMode
      ? await new Promise<string>((run) =>
          ask({ title, label: "File", value: `${name ?? file}.pbr`, ok: "Save", help: HELP.board, run }),
        )
      : await pickSave({
          name: `${dir.replace(/[\\/]+$/, "")}/${name ?? file}.pbr`,
          types: ["pbr"],
          title,
          home,
          help: HELP.board,
        });
    if (!chosen) return;
    const target = /\.pbr$/i.test(chosen) ? chosen : `${chosen}.pbr`;
    const o = { file, hub: ws?.kind === "hub", figures, variables, pinned, lastRun };
    const cards = await Promise.all(board.cards.map(async (c) => [c.id, await shownNow(c, o)] as const));
    // the scripts its figures came from, as they are now
    const scripts = [...new Set(board.cards.flatMap((c) => (c.kind !== "variable" && c.script ? [c.script] : [])))];
    const sources = (
      await Promise.all(
        scripts.map((p) =>
          textOf(p).then(
            (text) => ({ path: p, text }),
            () => null,
          ),
        ),
      )
    ).filter((s) => s !== null);
    const results = boardResults({
      board,
      shown: Object.fromEntries(cards),
      sources,
      created: new Date(),
      version,
      paperboat: await api.paperboat().then(
        (r) => r.version,
        () => null,
      ),
    });
    const said = (r: { path: string }) => {
      const folder = r.path.slice(0, r.path.length - baseName(r.path).length).replace(/[\\/]+$/, "");
      show(
        toast("julix.msg.board-saved", {
          board: board.name,
          name: baseName(r.path),
          where: guestMode ? folder || (ws?.name ?? "") : tilde(folder, home),
        }),
      );
      void saved?.();
    };
    try {
      // the system's dialog asked already before a file there is replaced; the typed path asks here
      said(await api.saveBoard(target, results, !guestMode && !!shell()));
    } catch (e) {
      if ((e as { id?: string }).id !== "julix.msg.board-pbr-exists") throw e;
      ask({
        title: `Replace ${baseName(target)}?`,
        note: `${tilde(target, home)} is there already. Replacing it writes this Board over it.`,
        ok: "Replace",
        danger: true,
        help: HELP.board,
        run: () => api.saveBoard(target, results, true).then(said, fail),
      });
    }
  } catch (e) {
    fail(e);
  }
}
