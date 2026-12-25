// The line over a script that names packages this computer doesn't have (client/scriptNames.ts, server/needs.ts): the
// kit's NeedsNotice, a row per package, each installed on a press. Looked up when the script shows, when it is saved and
// when a package comes or goes: never at every key, and opening and running never wait for it.
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { Dialog, Key } from "@paperboatlab/ui";
import { julia } from "@paperboatlab/ui/editor";
import { HostOnly, NeedsNotice, type NeedRow, refusedWork } from "@paperboatlab/ui/packages";
import { baseName } from "@paperboatlab/ui/workspace";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Install, ServerEvent } from "../shared/types.ts";
import { api } from "./api.ts";
import { packagesNamed } from "./scriptNames.ts";
import { editorView } from "./useDocument.ts";

/** The packages `text` names, by the editor's syntax tree (a state of its own where no editor shows that text). */
function named(text: string): string[] {
  const view = editorView();
  const state =
    view?.state.doc.toString() === text ? view.state : EditorState.create({ doc: text, extensions: julia.grammar() });
  return packagesNamed(ensureSyntaxTree(state, state.doc.length, 500) ?? syntaxTree(state), text);
}

function work(name: string, i: Install): NeedRow["work"] {
  if (i.state === "waits") return { state: "working", text: "waits" };
  if (i.state === "done") return { state: "done", text: "installed" };
  if (i.state === "failed") return refusedWork(name, i.why ?? "");
  return { state: "working", text: i.step ? `installing: ${i.step}` : "installing" };
}

const going = (i: Install) => i.state === "waits" || i.state === "installing";
const without = (all: Record<string, Install>, drop: (name: string, i: Install) => boolean) =>
  Object.fromEntries(Object.entries(all).filter(([name, i]) => !drop(name, i)));

export function useScriptNeeds(o: {
  /** The Julia script shown; null: there is no line (another file, or a guest who may not run code). */
  path: string | null;
  text: () => string;
  /** Changes with each save of it. */
  saved: string | number;
  /** A shared hub's guest: installing is the host's. */
  guest: boolean;
  fail: (error: unknown) => void;
}): { line: ReactNode; heard: (e: ServerEvent) => void } {
  const { path, saved } = o;
  const [found, setFound] = useState<{ path: string; named: string[]; missing: string[] } | null>(null);
  /** What the server told of installs, by name. */
  const [installs, setInstalls] = useState<Record<string, Install>>({});
  const [hidden, setHidden] = useState(false);
  const [again, setAgain] = useState(0); // packages came or went
  const [details, setDetails] = useState<{ name: string; why: string } | null>(null);
  const textNow = useRef(o.text);
  textNow.current = o.text;

  // a script that shows again shows its line again, with its Install keys: a refusal was that press's
  // biome-ignore lint/correctness/useExhaustiveDependencies: `path` is when to forget
  useEffect(() => {
    setHidden(false);
    setDetails(null);
    setInstalls((all) => without(all, (_, i) => i.state === "failed"));
  }, [path]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `saved` and `again` are when to look again
  useEffect(() => {
    if (path === null) return;
    const names = named(textNow.current());
    if (!names.length) return setFound(null);
    let over = false;
    api.needs(names).then(
      (r) => {
        if (over) return;
        setFound({ path, named: names, missing: r.missing });
        // one on its way is as the server says; one that ended unheard is forgotten
        setInstalls((all) => ({ ...without(all, (n, i) => r.missing.includes(n) && going(i)), ...r.installs }));
      },
      () => {}, // nothing to say
    );
    return () => {
      over = true;
    };
  }, [path, saved, again]);

  // "installed" stays on its rows while others are installed, and a moment after the last
  const busy = Object.values(installs).some(going);
  const done = Object.values(installs).some((i) => i.state === "done");
  useEffect(() => {
    if (busy || !done) return;
    const t = setTimeout(() => setInstalls((all) => without(all, (_, i) => i.state === "done")), 1500);
    return () => clearTimeout(t);
  }, [busy, done]);

  const rows: NeedRow[] = (found && found.path === path ? found.named : [])
    .filter((name) => found?.missing.includes(name) || installs[name]?.state === "done")
    .map((name) => ({
      kind: "julia-package",
      name,
      range: "",
      state: "missing",
      have: null,
      from: null,
      install: { package: name, version: "", update: false },
      sub: "Julia package",
      detail: "isn't installed",
      ...(installs[name] ? { work: work(name, installs[name]) } : {}),
    }));

  const install = (names: string[]) => {
    setInstalls((all) => ({ ...all, ...Object.fromEntries(names.map((n) => [n, { state: "waits" as const }])) }));
    api.installNeeds(names).catch((e) => {
      setInstalls((all) => without(all, (n) => names.includes(n)));
      o.fail(e);
    });
  };

  const heard = (e: ServerEvent) => {
    if (e.type !== "install") return setAgain((n) => n + 1);
    setInstalls((all) => ({ ...all, [e.name]: e.install }));
    if (e.install.state === "done") setFound((f) => f && { ...f, missing: f.missing.filter((n) => n !== e.name) });
  };

  const notice = !!path && !hidden && rows.length > 0 && (
    <NeedsNotice
      title={`${baseName(path)} needs ${rows.length} package${rows.length === 1 ? "" : "s"}.`}
      text={`It can't run without ${rows.length === 1 ? "it" : "them"}.`}
      needs={rows}
      onInstall={(r) => install([r.name])}
      onInstallAll={(all) => install(all.map((r) => r.name))}
      onDetails={(r) => setDetails({ name: r.name, why: r.work?.why ?? "" })}
      onHide={() => setHidden(true)}
    />
  );
  const line = (
    <>
      {notice && o.guest ? (
        <HostOnly why="Only the host can install packages." off>
          {notice}
        </HostOnly>
      ) : (
        notice
      )}
      {details && (
        <Dialog
          title={`${details.name} can't be installed`}
          wide
          onClose={() => setDetails(null)}
          actions={<Key onClick={() => setDetails(null)}>Close</Key>}
        >
          <pre className="toast-details">{details.why}</pre>
        </Dialog>
      )}
    </>
  );
  return { line, heard };
}
