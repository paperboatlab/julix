// The script panel: the editor's tabs, the open script (Code) and its footer. The session's part of it (what runs,
// its results, a debug run's stop) comes from the page's state; the steps on files and runs come from App.
import {
  PersonDisc,
  AppMark,
  Banner,
  describe,
  download,
  isWebPage,
  Key,
  Menu,
  Spinner,
  type MenuEntry,
  useInWindow,
  WebPageBar,
} from "@paperboatlab/ui";
import { EditorTabs, type DocStates, type EditorPos, type EditorSettings } from "@paperboatlab/ui/editor";
import type { Person } from "@paperboatlab/ui/editor/peers";
import { GoneBanner, mediaOf } from "@paperboatlab/ui/files";
import { OpenInKey } from "@paperboatlab/ui/preview";
import { baseName, fileClick, type AppEntry } from "@paperboatlab/ui/workspace";
import { type ComponentProps, useRef, useState, useSyncExternalStore } from "react";
import { session as juliaSession, type Breakpoint } from "./api.ts";
import type { Cell } from "../shared/cells.ts";
import { Code, type Runner } from "./Code.tsx";
import { SaveKeys } from "./guest.tsx";
import { HELP } from "./help.ts";
import type { Connection } from "./live.ts";
import { usePage } from "./state/page.tsx";
import { busyLines } from "./state/session.ts";
import type { Cursor } from "./store.ts";
import type { Doc } from "./useDraft.ts";

/** The editor footer's place: line, column and the cell at the cursor (of `cells`, as drawn). */
function Where({ cursor, cells }: { cursor: Cursor; cells: Cell[] }) {
  const { line, col } = useSyncExternalStore(cursor.sub, cursor.get);
  const at = cells.findIndex((c) => line >= c.from && line <= c.to);
  return (
    <span>
      Ln {line}, Col {col}
      {cells.length > 1 && at >= 0 ? ` · cell ${at + 1} of ${cells.length}` : ""}
    </span>
  );
}

/** What the share says of the host's script that takes a sentence: why it isn't in the file, and the copies of words
 *  that have no place in it. */
function ShareNote({ connection }: { connection: Connection }) {
  const { why } = connection.session.status();
  if (!connection.recovery.size && !why?.endsWith(".")) return null;
  return (
    <Banner className="file-strip" keys={<SaveKeys connection={connection} />}>
      {why ?? "Some of what you typed is not in this file."}
    </Banner>
  );
}

/** The breakpoint gutter's right-click menu, at the pointer and whole in the window. */
function BreakpointMenu({ at, ...menu }: { at: { x: number; y: number } } & ComponentProps<typeof Menu>) {
  const box = useRef<HTMLDivElement>(null);
  useInWindow(box, at);
  return (
    <div ref={box} className="file-menu own gmenu">
      <Menu {...menu} />
    </div>
  );
}

export function ScriptPanel({
  guest,
  live,
  unavailable,
  apps,
  openOther,
  strip,
  onShow,
  onClose,
  tabMenu,
  onKeep,
  unsavedAt,
  isJl,
  bpItems,
  readOnly,
  onNewScript,
  doc,
  editorKey,
  docStates,
  text,
  onEdit,
  cursor,
  cells,
  editor,
  breakpoints,
  onBreakpoint,
  onBreakpointsMoved,
  onFigure,
  appTheme,
  run,
  onSaveAs,
}: {
  /** The tabs in their order (pinned first). */
  guest?: import("./guest.tsx").Guest;
  /** The host's script while the hub is shared. */
  live?: ReturnType<typeof import("./useHostLive.ts").useHostLive>;
  unavailable: boolean;
  apps: AppEntry[];
  openOther: (path: string) => void;
  strip: string[];
  onShow: (path: string) => void;
  onClose: (path: string) => void;
  tabMenu: (path: string) => MenuEntry[];
  onKeep: (path: string) => void;
  /** The shown script has unsaved typing. */
  unsavedAt: (p: string) => boolean;
  /** The shown file is a Julia script. */
  isJl: boolean;
  /** The breakpoint gutter's right-click menu. */
  bpItems: (at: { path: string; line: number }) => MenuEntry[];
  readOnly: boolean;
  onNewScript: () => void;
  doc: Doc | null;
  /** Names the host's editor: the same one while a share renames its script (useDocument.ts). */
  editorKey: number;
  docStates: DocStates;
  /** The shown script's text: what is typed, else what is on disk. */
  text: string;
  onEdit: (text: string) => void;
  cursor: Cursor;
  /** The script's cells, for the footer. */
  cells: Cell[];
  editor: EditorSettings;
  /** Breakpoints per file. */
  breakpoints: Record<string, Breakpoint[]>;
  onBreakpoint: (path: string, line: number) => void;
  onBreakpointsMoved: (path: string, list: Breakpoint[]) => void;
  onFigure: (run: string, n: number) => void;
  appTheme: "light" | "dark";
  run: Runner;
  /** File › Save as…, for the host's script that is in the trash or gone. */
  onSaveAs: () => void;
}) {
  const [people, setPeople] = useState<Person[]>([]);
  const { state: page, dispatch } = usePage();
  const { current, preview, pinned } = page.tabs;
  const { state, paused, results, variables } = page.session;
  const other = current && fileClick(current, { apps, self: "julix", click: "preview" });
  const busy = busyLines(page.session);
  const [bpAt, setBpAt] = useState<{ path: string; line: number; x: number; y: number } | null>(null); // the breakpoint gutter's right-click menu
  return (
    <section className="panel ed" aria-label="Script" data-help={HELP.script} data-focus tabIndex={-1}>
      <EditorTabs
        label="Open scripts"
        current={current}
        onShow={onShow}
        onClose={onClose}
        menu={tabMenu}
        onKeep={onKeep}
        tabs={strip.map((p) => ({
          id: p,
          icon: busy?.path === p ? <Spinner size={12} label="Running" /> : undefined,
          dirty: unsavedAt(p),
          pinned: pinned.has(p),
          preview: p === preview,
        }))}
        onUnpin={(p) => dispatch({ type: "tabs/pin", path: p, on: false })}
      >
        {current &&
          other &&
          other.go === "here" &&
          (other.app ? (
            <OpenInKey app={other.app.name} label={other.app.label} onClick={() => openOther(current)} />
          ) : (
            other.words
          ))}
      </EditorTabs>
      {bpAt && (
        <BreakpointMenu
          at={bpAt}
          label={`${baseName(bpAt.path)}:${bpAt.line}: breakpoint`}
          items={bpItems(bpAt)}
          onClose={() => setBpAt(null)}
        />
      )}
      <div className="body">
        {current && guest?.banner}
        {current && live?.connection && <ShareNote connection={live.connection} />}
        {current && live?.astray && (
          <GoneBanner
            className="file-strip"
            {...live.astray}
            onSaveAs={doc?.path === current ? onSaveAs : undefined}
            onDownload={doc?.path === current ? () => download(baseName(current), new Blob([text])) : undefined}
          />
        )}
        {!current && (
          <div className="empty-state">
            <div className="welcome">
              <AppMark app="julix" size={72} idle label="" />
              <p>
                {guest ? (
                  unavailable ? (
                    "The requested file is unavailable or not shared. Choose an available file from Files."
                  ) : (
                    "Open a shared script in Files."
                  )
                ) : (
                  <>Open a script, or make one. The examples open from {describe("Ctrl K")}: Open example.</>
                )}
              </p>
              {!guest && !readOnly && (
                <span>
                  <Key kind="primary" icon="new-file" onClick={onNewScript}>
                    New script
                  </Key>
                </span>
              )}
            </div>
          </div>
        )}
        {doc &&
          doc.path === current &&
          !doc.left &&
          (mediaOf(doc.path) === "image" ? (
            <p className="empty-state">An image: Julix edits scripts and text.</p>
          ) : doc.notText ? (
            <p className="empty-state">Not a text file: Julix opens only UTF-8 text.</p>
          ) : (
            <>
              {isWebPage(doc.path) && !guest && <WebPageBar path={doc.path} />}
              <Code
                key={guest?.connection?.id ?? editorKey}
                connection={guest?.connection}
                onEditor={live?.onEditor}
                noDebug={!!guest?.blocked}
                onPeople={guest ? setPeople : undefined}
                states={docStates}
                path={doc.path}
                text={text}
                onChange={onEdit}
                onPos={(p: EditorPos) => cursor.set({ line: p.line, col: p.col })}
                busy={busy?.path === doc.path ? busy : undefined}
                settings={editor}
                breakpoints={breakpoints[doc.path]}
                onBreakpoint={(l) => onBreakpoint(doc.path, l)}
                onBreakpointsMoved={(list) => onBreakpointsMoved(doc.path, list)}
                onBreakpointMenu={(line, x, y) => setBpAt({ path: doc.path, line, x, y })}
                stopAt={paused?.source === doc.path ? paused.line : undefined}
                results={results[doc.path]}
                variables={variables}
                onFigure={onFigure}
                appTheme={appTheme}
                session={state === "running" && !guest?.blocked ? juliaSession : undefined}
                readOnly={readOnly}
                run={run}
              />
            </>
          ))}
      </div>
      {doc && isJl && (
        <div className="efoot">
          <Where cursor={cursor} cells={cells} />
          {!guest?.hub && people.map((p) => <PersonDisc key={p.by} name={p.name} color={p.color} />)}
          {/* that a guest may only edit is said by the dock and the REPL, not here as well */}
          {!guest?.blocked && (
            <span className="efoot-keys">
              <span>
                <kbd className="kbd">{describe("Ctrl Enter")}</kbd> cell
              </span>
              <span>
                <kbd className="kbd">Shift Enter</kbd> line
              </span>
              <span>
                <kbd className="kbd">F5</kbd> file
              </span>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
