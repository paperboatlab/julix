// The signals of the results file (.pbr) a variable was loaded from, listed under it: each with its size, its unit and a
// small curve, and open as the kit's plot. They are read from the file, by Paperboat's results service, and read again
// as the file grows or is edited: the variable itself holds what it was loaded with.
import { VariableRow } from "@paperboatlab/ui";
import { ResultsPlot, Sparkline } from "@paperboatlab/ui/plot";
import { openResults, type RemoteResults, type ResultsSignal, type ResultsThin } from "@paperboatlab/ui/results";
import { useEffect, useMemo, useRef, useState } from "react";
import { resultsFiles, type Variable } from "./api.ts";
import { seriesWidth } from "../shared/series.ts";

/** At most this many signals are listed at once; the filter finds another. */
const LISTED = 50;
/** A curve's parts, of each its first, lowest, highest and last sample. */
const BUCKETS = 24;

type File = { file: RemoteResults; read: number } | { why: string };

/** The results file at `path`, read again (`read` goes up) each time it changes. While it can't be read, it is asked for
 *  again with each change of the session's variables (`v`): a run may have written it. */
function useResultsFile(path: string, v: Variable): File | null {
  const [shown, setShown] = useState<File | null>(null);
  const again = shown && "why" in shown ? v : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `again` asks for a file that couldn't be read once more
  useEffect(() => {
    let live = true;
    let read = 0;
    let close: (() => void) | undefined;
    const failed = (e: unknown) => live && setShown({ why: e instanceof Error ? e.message : String(e) });
    openResults(path, { client: resultsFiles })
      .then((file) => {
        if (!live) return;
        if (file.opens !== "kind") throw new Error("not results that this Julix reads");
        const tell = () => setShown({ file, read: ++read });
        close = file.subscribe((e) => {
          if (e.event === "removed" || e.event === "renamed") failed(new Error("the file is no longer there"));
          else if (live) tell();
        });
        tell();
      }, failed)
      .catch(failed);
    return () => {
      live = false;
      close?.();
    };
  }, [path, again]);
  return shown;
}

/** Each column's thinned samples, for the small curves; asked for again as the file is read again, one ask at a time. */
function useCurves(file: RemoteResults | null, read: number, columns: string) {
  const [curves, setCurves] = useState<Record<string, ResultsThin>>({});
  const asking = useRef(Promise.resolve());
  // biome-ignore lint/correctness/useExhaustiveDependencies: `read` says that the same file has other samples
  useEffect(() => {
    if (!file || !columns) return;
    let live = true;
    const wanted = new Set(columns.split("\n"));
    asking.current = asking.current.then(async () => {
      if (!live) return;
      const tables = file.tables.map((t) => ({
        id: t.id,
        columns: t.signals.flatMap((s) => s.columns.filter((c) => wanted.has(c))),
      }));
      const each = await Promise.all(
        tables
          .filter((t) => t.columns.length)
          .map((t) => file.thin(t.id, { buckets: BUCKETS, columns: t.columns }).catch(() => ({}))),
      );
      if (live) setCurves(Object.assign({}, ...each));
    });
    return () => {
      live = false;
    };
  }, [file, read, columns]);
  return curves;
}

/** What the filter finds a signal by: its id, as code has it, and what it is called. */
const namesOf = (s: ResultsSignal) => `${s.id} ${s.name ?? ""}`;

/** What a signal's row says under its name: what it is called, its size and its unit. */
const typeOf = (s: ResultsSignal, rows: number) =>
  [s.name ?? "Signal", [rows, ...(s.shape ?? [])].join(" × "), s.unit].filter(Boolean).join(" · ");

export function ResultsRows({
  v,
  path,
  filter,
  open,
  onOpen,
  onSignals,
  onError,
}: {
  v: Variable;
  path: string;
  /** Only the signals whose name holds it; "" all. */
  filter: string;
  /** The signal that is open, by its id. */
  open: string | null;
  onOpen: (id: string) => void;
  /** What each of the file's signals is found by, as the file is read. */
  onSignals: (names: string[]) => void;
  /** A picture or an export of the plot that failed. */
  onError: (e: unknown) => void;
}) {
  const shown = useResultsFile(path, v);
  const file = shown && "file" in shown ? shown.file : null;
  const read = shown && "read" in shown ? shown.read : 0;
  const tell = useRef(onSignals);
  tell.current = onSignals;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `read` says that the same file has other signals
  useEffect(() => {
    if (file) tell.current(file.signals.map(namesOf));
  }, [file, read]);
  const found = (file?.signals ?? []).filter((s) => matches(namesOf(s), filter));
  const listed = found.slice(0, LISTED);
  // a matrix's curve is its first channel's; a text signal has none
  const columns = listed.filter((s) => s.type !== "text").map((s) => s.columns[0]);
  const curves = useCurves(file, read, columns.join("\n"));
  if (shown && "why" in shown) return <p className="var-results-note">{`${path}: ${shown.why}`}</p>;
  if (!file) return null;
  const state = file.running ? "Still being written" : file.stopped ? "Stopped before its end" : "";
  return (
    <div className="var-recorded">
      {(state || file.edited) && (
        <p className="var-results-note">{[state, file.edited && "Edited"].filter(Boolean).join(" · ")}</p>
      )}
      {listed.map((s) => {
        const curve = [...(curves[s.columns[0]]?.v ?? [])].filter(Number.isFinite);
        return (
          <VariableRow
            key={s.id}
            name={s.id}
            type={typeOf(s, file.table(s.table)?.rows ?? 0)}
            value={
              curve.length > 1 && (
                <Sparkline values={curve} width={64} height={20} color="var(--accent)" label={`${s.id}: its curve`} />
              )
            }
            open={open === s.id}
            onOpen={() => onOpen(s.id)}
          >
            {/* the plot reads an edited file again by itself being made again; a growing one it follows */}
            <Signal key={file.etag} file={file} s={s} onError={onError} />
          </VariableRow>
        );
      })}
      {found.length > listed.length && (
        <p className="var-results-note">{`${listed.length} of ${found.length} signals: filter by name for another`}</p>
      )}
    </div>
  );
}

export const matches = (name: string, filter: string) => name.toLowerCase().includes(filter.toLowerCase());

/** An open signal: the kit's plot of it, and what the file says of it. */
function Signal({ file, s, onError }: { file: RemoteResults; s: ResultsSignal; onError: (e: unknown) => void }) {
  const view = useMemo(() => ({ signals: [s.id] }), [s.id]);
  return (
    <div className="insp">
      {s.description && <small>{s.description}</small>}
      {s.type === "text" || seriesWidth(s.shape ?? []) === 0 ? (
        <small>Text: read it in the session</small>
      ) : (
        <div className="var-results-plot">
          <ResultsPlot
            results={[file]}
            view={view}
            client={resultsFiles}
            app="julix"
            onNotice={(text, failed) => failed && onError(new Error(text))}
          />
        </div>
      )}
    </div>
  );
}
