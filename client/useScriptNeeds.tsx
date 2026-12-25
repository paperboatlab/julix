// The line over a script that names packages this computer doesn't have (client/scriptNames.ts, server/needs.ts): the
// kit's NeedsNotice, a row per package, each installed on a press. Looked up when a script opens, when the caret leaves
// a `using` or `import` that changed, when the text is changed from outside, when a run starts and as packages come and
// go: never while one is typed, and opening and running never wait for it.
import type { Language } from "@codemirror/language";
import type { Text } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { Dialog, Key } from "@paperboatlab/ui";
import { julia } from "@paperboatlab/ui/editor";
import { HostOnly, NeedsNotice, type NeedRow, refusedWork } from "@paperboatlab/ui/packages";
import { baseName } from "@paperboatlab/ui/workspace";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Install, ServerEvent } from "../shared/types.ts";
import { api } from "./api.ts";
import { type Import, importsIn, namesOf } from "./scriptNames.ts";
import { onCaretLine, onOutsideChange } from "./scriptWatch.ts";

const imports = (text: string) => importsIn(text, (julia.grammar() as unknown as Language).parser);

const read = new WeakMap<Text, Import[]>();
/** The statements of an editor's text, read once for each text: a caret that moves costs nothing. */
function importsOf(doc: Text) {
  let found = read.get(doc);
  if (!found) {
    found = imports(doc.toString());
    read.set(doc, found);
  }
  return found;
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

/** The line's height: a third of the script's panel at most, so the script keeps the rest, and no more than the head
 *  and four rows (one row at least, however low the window). The other rows scroll under the head, and one that takes
 *  the keys comes out from under it. */
function fit(box: HTMLElement) {
  const notice = box.querySelector<HTMLElement>(":scope > .needs-notice");
  const panel = box.parentElement?.querySelector<HTMLElement>(":scope > .top");
  if (!notice || !panel) return;
  const rows = [...notice.querySelectorAll<HTMLElement>(".needs-row")].map((r) => r.offsetHeight);
  const first = (n: number) => rows.slice(0, n).reduce((all, h) => all + h, 0);
  const head = notice.querySelector<HTMLElement>(".needs-head")?.offsetHeight ?? 0;
  // what else stands in the line (a guest's sentence) is of the same third
  const third = (panel.offsetHeight + box.offsetHeight) / 3 - (box.offsetHeight - notice.offsetHeight);
  notice.style.maxHeight = `${Math.max(head + first(1) + 2, Math.min(head + first(4) + 2, third))}px`;
  notice.style.scrollPaddingTop = `${head}px`;
}

/** These refusals as a row shows them once it is opened again: their words, and the Install key. */
const again = (all: Record<string, Install>, shown: Set<string>): Record<string, Install> =>
  Object.fromEntries(
    Object.entries(all).map(([name, i]) => [
      name,
      i.state === "failed" && !i.again && shown.has(name)
        ? { ...i, again: true, why: refusedWork(name, i.why ?? "").text }
        : i,
    ]),
  );

/** What was found for a script: the names it was asked with, and those of them that are missing. */
type Found = { path: string; names: string[]; missing: string[] };

export function useScriptNeeds(o: {
  /** The Julia script the window shows; null: there is no line (another file, or a guest who may not run code). */
  path: string | null;
  /** Its text is here: a guest's joins a moment after the script is chosen. */
  here: boolean;
  text: () => string;
  /** A shared hub's guest: installing is the host's. */
  guest: boolean;
  fail: (error: unknown) => void;
}): { line: ReactNode; heard: (e: ServerEvent) => void } {
  const { path } = o;
  const [founds, setFounds] = useState<Record<string, Found>>({});
  /** What the server told of installs, by name. */
  const [installs, setInstalls] = useState<Record<string, Install>>({});
  /** The script whose line × took away. */
  const [hidden, setHidden] = useState<string | null>(null);
  const [details, setDetails] = useState<{ name: string; why: string } | null>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  // what `heard` reads: the page listens with the one it was given at its start
  const shown = useRef<string | null>(null);
  shown.current = o.here ? path : null;
  const textNow = useRef(o.text);
  textNow.current = o.text;
  /** The last lookup of the script shown: its names, and the code of its statements then. */
  const asked = useRef<{ path: string; names: string[]; code: Set<string> } | null>(null);
  const turns = useRef(new Map<string, number>());
  const ran = useRef("");
  const still = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The refusals the line has shown. */
  const refused = useRef(new Set<string>());

  const ask = (script: string, names: string[]) => {
    const turn = (turns.current.get(script) ?? 0) + 1;
    turns.current.set(script, turn);
    const found = (missing: string[]) => setFounds((f) => ({ ...f, [script]: { path: script, names, missing } }));
    if (!names.length) return found([]);
    api.needs(names, script).then(
      (r) => {
        if (turns.current.get(script) !== turn) return; // asked again since
        found(r.missing);
        // one on its way is as the server says, one that ended unheard is forgotten, and so is a refusal of one that
        // is there now
        setInstalls((all) => ({
          ...without(all, (n, i) => (r.missing.includes(n) ? going(i) : i.state === "failed" && names.includes(n))),
          ...r.installs,
        }));
      },
      () => {}, // nothing to say
    );
  };
  const lookUp = (script: string, found: Import[]) => {
    const names = namesOf(found);
    asked.current = { path: script, names, code: new Set(found.map((i) => i.code)) };
    ask(script, names);
  };

  // another script shows: its line is there again if it was hidden, and a refusal seen has its Install key again
  // biome-ignore lint/correctness/useExhaustiveDependencies: `path` is when
  useLayoutEffect(() => {
    setHidden(null);
    setDetails(null);
    const seen = refused.current;
    refused.current = new Set();
    setInstalls((all) => again(all, seen));
  }, [path]);
  // its text is here: looked up
  // biome-ignore lint/correctness/useExhaustiveDependencies: `path` and `here` are when
  useLayoutEffect(() => {
    clearTimeout(still.current);
    if (path === null || !o.here) asked.current = null;
    else lookUp(path, imports(textNow.current()));
  }, [path, o.here]);

  // the caret left a line: looked up if the script names something else now, unless it stands in what changed
  const left = (view: EditorView) => {
    const last = asked.current;
    if (path === null || last?.path !== path) return;
    const found = importsOf(view.state.doc);
    const line = view.state.doc.lineAt(view.state.selection.main.head).number;
    if (found.some((i) => i.from <= line && line <= i.to && !last.code.has(i.code))) return;
    if (namesOf(found).join() !== last.names.join()) lookUp(path, found);
  };
  const leftNow = useRef(left);
  leftNow.current = left;
  useEffect(() => onCaretLine((view) => leftNow.current(view)), []);

  // changed from outside: looked up as when the script opens, once the text is still (another's typing comes letter by
  // letter)
  const changed = () => {
    clearTimeout(still.current);
    still.current = setTimeout(() => {
      const script = shown.current;
      if (script === null) return;
      const found = imports(textNow.current());
      if (namesOf(found).join() !== asked.current?.names.join()) lookUp(script, found);
    }, 500);
  };
  const changedNow = useRef(changed);
  changedNow.current = changed;
  useEffect(() => onOutsideChange(() => changedNow.current()), []);

  // "installed" stays on its rows while others are installed, and a moment after the last
  const busy = Object.values(installs).some(going);
  const done = Object.values(installs).some((i) => i.state === "done");
  useEffect(() => {
    if (busy || !done) return;
    const t = setTimeout(() => setInstalls((all) => without(all, (_, i) => i.state === "done")), 1500);
    return () => clearTimeout(t);
  }, [busy, done]);

  // till a script's own answer is there, the line that showed stays a moment: from one script to the next it doesn't
  // go and come
  const held = useRef<Found | null>(null);
  const waits = path !== null && !founds[path];
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waits) return setLate(false);
    const t = setTimeout(() => setLate(true), 300);
    return () => clearTimeout(t);
  }, [waits]);
  const here = path === null ? null : (founds[path] ?? (late ? null : held.current));
  const rows: NeedRow[] = (here?.names ?? [])
    .filter((name) => here?.missing.includes(name) || installs[name]?.state === "done")
    .map((name) => {
      const i = installs[name];
      return {
        kind: "julia-package",
        name,
        range: "",
        state: "missing",
        have: null,
        from: null,
        install: { package: name, version: "", update: false },
        sub: "Julia package",
        // one stopped because it hung says so where the row has its Install key
        detail: i?.again ? i.why : "isn't installed",
        ...(i && !i.again ? { work: work(name, i) } : {}),
      };
    });
  useLayoutEffect(() => {
    if (path === null) held.current = null;
    else if (founds[path]) held.current = rows.length && hidden !== path ? founds[path] : null;
    // the one that was held is over when its time is, also for the scripts after this one
    else if (late) held.current = null;
  });

  const install = (names: string[]) => {
    setInstalls((all) => ({ ...all, ...Object.fromEntries(names.map((n) => [n, { state: "waits" as const }])) }));
    api.installNeeds(names).catch((e) => {
      setInstalls((all) => without(all, (n) => names.includes(n)));
      o.fail(e);
    });
  };

  const heard = (e: ServerEvent) => {
    const script = shown.current;
    if (e.type === "run") {
      // a run of this script starts
      if (script === null || e.run.source !== script || e.run.id === ran.current) return;
      if (e.run.state !== "queued" && e.run.state !== "running") return;
      ran.current = e.run.id;
      lookUp(script, imports(textNow.current()));
    } else if (e.type === "install") {
      setInstalls((all) => ({ ...all, [e.name]: e.install }));
      if (e.install.state === "done")
        setFounds((f) =>
          Object.fromEntries(
            Object.entries(f).map(([k, v]) => [k, { ...v, missing: v.missing.filter((n) => n !== e.name) }]),
          ),
        );
    } else if (script !== null && asked.current?.path === script) ask(script, asked.current.names); // came or went
  };

  const missing = rows.filter((r) => installs[r.name]?.state !== "done").length;
  const visible = !!here && hidden !== here.path && rows.length > 0;
  useLayoutEffect(() => {
    if (visible) for (const r of rows) if (r.work?.state === "failed") refused.current.add(r.name);
  });
  const notice = visible && here && (
    <NeedsNotice
      title={
        missing
          ? `${baseName(here.path)} needs ${missing} package${missing === 1 ? "" : "s"}.`
          : `${baseName(here.path)} has its packages.`
      }
      text={missing ? `It can't run without ${missing === 1 ? "it" : "them"}.` : undefined}
      needs={rows}
      onInstall={(r) => install([r.name])}
      onInstallAll={(all) => install(all.map((r) => r.name))}
      onDetails={(r) => setDetails({ name: r.name, why: r.work?.why ?? "" })}
      onHide={() => setHidden(here.path)}
    />
  );
  useLayoutEffect(() => {
    if (!box) return;
    // a guest's Install keys are the host's; × is theirs
    if (o.guest) for (const k of box.querySelectorAll<HTMLButtonElement>(".needs-notice button.key")) k.disabled = true;
    fit(box);
  });
  useEffect(() => {
    const panel = box?.parentElement?.querySelector(":scope > .top");
    if (!box || !panel) return;
    const seen = new ResizeObserver(() => fit(box));
    seen.observe(panel);
    return () => seen.disconnect();
  }, [box]);

  const line = (
    <>
      <div className="needs-line" ref={setBox}>
        {notice && o.guest && (
          <HostOnly why="Only the host can install packages." off>
            {null}
          </HostOnly>
        )}
        {notice}
      </div>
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
