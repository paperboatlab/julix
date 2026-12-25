// The Workspace card: the session's variables (filtered by name), the debugger (Debug.tsx), and every
// figure kept, by run. A variable's row and a figure's card are dragged out of it to a Board (the kit's useFolderBoards).
import {
  clockTime,
  Key,
  PictureCard,
  PictureCardGroup,
  Tabs,
  VariableEditor,
  VariableList,
  VariableRow,
  type ValueGridValue,
} from "@paperboatlab/ui";
import { Plot2D } from "@paperboatlab/ui/plot";
import { type DragEvent, Fragment, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, guestMode, type Figure, type Values, type Variable } from "./api.ts";
import { readVariable, type VariableAccess } from "./variableAccess.ts";
import { matches, ResultsRows } from "./ResultsRows.tsx";
import { SeriesInspector } from "./SeriesInspector.tsx";
import { FIGURE, type SeriesRow } from "../shared/types.ts";

import type { FigureRef } from "./state/figures.ts";
import { type Dragged, sourceName } from "./board/model.ts";
import { exactCells, finiteSamples, type Num, toNumber, toNumbers } from "../shared/numbers.ts";
import { arraySize, ValuesTable } from "./ValuesTable.tsx";

// the figure's drawing is its own part of the page, loaded when it is first wanted (as the Figure pane loads it)
const Previews = lazy(() => import("./figure/Figure.tsx").then((m) => ({ default: m.Previews })));

/** What a type is, briefly: `Matrix{Float64}` stays, a long parametric type keeps its head. */
const short = (t: string) => (t.length > 28 ? `${t.slice(0, t.indexOf("{") > 0 ? t.indexOf("{") : 26)}{…}` : t);

export type WorkspaceTab = "vars" | "debug" | "figs";
export function WorkspacePanel({
  tab,
  onTab,
  variables,
  figures,
  shown,
  onShow,
  onRemove,
  onCopy,
  onError,
  debug,
  paused,
  onDragOut,
}: {
  tab: WorkspaceTab;
  onTab: (t: WorkspaceTab) => void;
  variables: Variable[];
  figures: Figure[];
  debug: ReactNode;
  paused: boolean;
  shown: FigureRef | null;
  onShow: (f: FigureRef) => void;
  /** Figures deleted (a card's ×, Delete on it, its run's ×): the page asks first when they are on a Board. */
  onRemove: (figures: Figure[]) => void;
  onCopy: (text: string, what: string) => void;
  onError: (e: unknown) => void;
  /** A variable's row or a figure's card dragged (to a Board, once it leaves the panel); absent: neither drags. */
  onDragOut?: (d: Dragged, e: DragEvent) => void;
}) {
  const [filter, setFilter] = useState("");
  // the signals of the results files that variables were loaded from, by the file's path, as ResultsRows reads them
  const [signals, setSignals] = useState<Record<string, string[]>>({});
  const vars = useMemo(
    () =>
      variables.filter((v) =>
        [
          v.name,
          ...(v.recorded ?? []).map((r) => `${v.name}.${r.name}`),
          ...((v.results && signals[v.results]) || []),
        ].some((n) => matches(n, filter)),
      ),
    [variables, signals, filter],
  );
  const runs = useMemo(() => {
    const m = new Map<string, Figure[]>();
    for (const f of figures) m.set(f.run, [...(m.get(f.run) ?? []), f]);
    return [...m.entries()];
  }, [figures]);
  const [sel, setSel] = useState<string | null>(null);
  // the variable editor (the kit's): numbers as a table that edits the session's variable; anything else as text
  // `was`: what it opened on, exactly (the grid holds doubles: NaN, Inf and a big integer need it to go back unchanged)
  const [editing, setEditing] = useState<{
    v: Variable;
    value: ValueGridValue | string;
    set?: VariableAccess["set"];
    was?: Num | Num[] | Num[][];
  } | null>(null);
  const [openSeries, setOpenSeries] = useState<string | null>(null);
  const edit = (v: Variable) =>
    readVariable(v.name).then(
      ({ value: r, set }) => {
        if (r?.kind === "series" && r.meta) {
          setSel(v.name);
          setOpenSeries(v.name);
          return;
        }
        setEditing({
          v,
          set,
          value: !r
            ? v.summary
            : r.kind === "scalar"
              ? toNumber(r.value)
              : r.kind === "vector"
                ? toNumbers(r.values)
                : r.kind === "matrix"
                  ? r.rows.map(toNumbers)
                  : v.summary,
          was:
            r?.kind === "scalar"
              ? r.value
              : r?.kind === "vector"
                ? r.values
                : r?.kind === "matrix"
                  ? r.rows
                  : undefined,
        });
      },
      () => setEditing({ v, value: v.summary }),
    );

  return (
    <>
      <Tabs
        label="Workspace"
        value={tab}
        onChange={onTab}
        tabs={[
          { value: "vars", label: "Variables", count: variables.length },
          { value: "debug", label: "Debug", count: paused ? "paused" : undefined },
          { value: "figs", label: "Figures", count: figures.length },
        ]}
      />
      {tab === "debug" && debug}
      {tab === "vars" && (
        <>
          <label className="well vfilt">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter variables"
              aria-label="Filter variables"
            />
            <em>{vars.length}</em>
          </label>
          <VariableList>
            {variables.length === 0 && (
              <p className="empty-note">
                No variables yet. Run a script (F5) or type in the REPL; what you define shows here.
              </p>
            )}
            {/* a row opens in place to its inspector; a double-click (or the inspector's Open key) opens the editor */}
            {vars.map((v) => (
              <Fragment key={v.name}>
                {/* biome-ignore lint/a11y/noStaticElementInteractions: a double-click on a row's head is the mouse's shortcut; the keyboard has the inspector's Open key */}
                <div
                  title={`${v.name}::${v.type}\n${v.summary}\n\nDouble-click opens it${onDragOut ? "; drag it to a Board" : ""}`}
                  onDoubleClick={(e) => (e.target as Element).closest(".var-row-head") && edit(v)}
                >
                  <VariableRow
                    name={v.name}
                    type={
                      v.series
                        ? seriesType(v.series)
                        : v.recorded
                          ? // without its module's name, so the count fits the row
                            `${short(v.type.replace(/^JulixBase\./, ""))} · ${v.recorded.length} series`
                          : v.results
                            ? `Results${v.results in signals ? ` · ${signals[v.results].length} signals` : ""}`
                            : `${short(v.type)}${v.size !== undefined && !/^\d/.test(v.summary) ? ` · ${v.size}` : ""}`
                    }
                    value={v.series?.span ?? v.results ?? v.summary}
                    open={sel === v.name}
                    onOpen={() => {
                      setSel(v.name);
                      setOpenSeries(null);
                    }}
                    onDragStart={onDragOut && ((e) => onDragOut({ kind: "variable", name: v.name, type: v.type }, e))}
                  >
                    <Inspect
                      key={openSeries === v.name ? "samples" : "inspect"}
                      initialSamples={openSeries === v.name}
                      onError={onError}
                      v={v}
                      onCopy={onCopy}
                      onEdit={() => edit(v)}
                    />
                  </VariableRow>
                </div>
                {v.results && (
                  <ResultsRows
                    v={v}
                    path={v.results}
                    filter={matches(v.name, filter) ? "" : filter}
                    open={sel?.startsWith(`${v.name}\n`) ? sel.slice(v.name.length + 1) : null}
                    onOpen={(id) => {
                      setSel(`${v.name}\n${id}`);
                      setOpenSeries(null);
                    }}
                    onSignals={(names) => setSignals((all) => ({ ...all, [v.results as string]: names }))}
                    onError={onError}
                  />
                )}
                {v.recorded && (
                  // what the run recorded, listed under it (MATLAB's out.name)
                  <div className="var-recorded">
                    {v.recorded.map((r) => (
                      <VariableRow
                        key={r.name}
                        name={r.name}
                        type={seriesType(r)}
                        value={r.span}
                        open={sel === `${v.name}\n${r.name}`}
                        onOpen={() => {
                          setSel(`${v.name}\n${r.name}`);
                          setOpenSeries(null);
                        }}
                      >
                        <Recorded v={v} name={r.name} onError={onError} />
                      </VariableRow>
                    ))}
                  </div>
                )}
              </Fragment>
            ))}
          </VariableList>
        </>
      )}
      {tab === "figs" && (
        <div className="scroll">
          <Suspense fallback={null}>
            <Previews figures={figures} />
          </Suspense>
          {figures.length === 0 && (
            <p className="empty-note">
              No figures yet. Anything your code shows as SVG or PNG appears here, by run
              {guestMode ? "." : "; try the example 03 JulixPlot."}
            </p>
          )}
          {runs.map(([run, fs]) => (
            <PictureCardGroup
              key={run}
              name={sourceName(fs[0].source)}
              time={clockTime(fs[0].time)}
              count={`${fs.length} ${fs.length === 1 ? "figure" : "figures"}`}
              onRemove={() => onRemove(fs)}
              removeLabel="Delete the figures of this run"
            >
              {fs.map((f) => (
                <PictureCard
                  key={f.n}
                  picture={
                    f.mime !== FIGURE ? (
                      <img src={api.figure(f)} alt="" loading="lazy" draggable={false} />
                    ) : f.thumb ? (
                      <img src={api.thumb(f)} alt="" loading="lazy" draggable={false} />
                    ) : (
                      "plot"
                    )
                  }
                  paper={f.mime === FIGURE && !!f.thumb}
                  name={`Figure ${f.n}`}
                  sub={`${sourceName(f.source)} · ${f.mime === FIGURE ? "JulixPlot" : f.mime === "image/png" ? "PNG" : "SVG"}`}
                  wrap
                  on={shown?.run === run && shown.n === f.n}
                  onOpen={() => onShow({ run, n: f.n })}
                  onRemove={() => onRemove([f])}
                  onDragStart={
                    onDragOut && ((e) => onDragOut({ kind: "figure", script: f.source, figure: f.n, run }, e))
                  }
                  title={onDragOut ? "Show it; drag it to a Board" : undefined}
                  labels={{ remove: `Delete Figure ${f.n} of ${sourceName(f.source)}` }}
                />
              ))}
            </PictureCardGroup>
          ))}
        </div>
      )}
      {editing && (
        <VariableEditor
          name={editing.v.name}
          type={editing.v.type}
          value={editing.value}
          tags={[editing.v.type, typeof editing.value === "string" ? "read-only" : "edits the session"]}
          onChange={(value) => {
            setEditing({ ...editing, value });
            const grid = value as number | number[] | number[][];
            editing.set?.(editing.was === undefined ? grid : exactCells(grid, editing.was)).catch(onError);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

const seriesType = (s: SeriesRow) => ["Series", s.size.join(" × "), s.unit].filter(Boolean).join(" · ");

/** An open recorded series of a run `v`: the series inspector, read only. */
function Recorded({ v, name, onError }: { v: Variable; name: string; onError: (e: unknown) => void }) {
  const [vals, setVals] = useState<Values | null>(null);
  useEffect(() => {
    let live = true;
    readVariable(v.name, name).then(
      (r) => live && setVals(r.value),
      () => live && setVals(null),
    );
    return () => {
      live = false;
    };
  }, [v, name]);
  if (vals?.kind !== "series" || !vals.meta) return null;
  return (
    <SeriesInspector name={`${v.name}.${name}`} s={vals} meta={vals.meta} initialSamples={false} onError={onError} />
  );
}

/** The open variable (inside its kit VariableRow): its value; a real vector or matrix as a table of its values by
 *  index, with its size and element type (never a graph: a vector holds no times); a time series (JulixBase's Series,
 *  ResultSeries or SystemRun) drawn over its times (Plot2D). The numbers come from the session when the variable
 *  changes; a scalar or anything else shows its value only. */
function Inspect({
  v,
  onCopy,
  onEdit,
  initialSamples,
  onError,
}: {
  initialSamples: boolean;
  onError: (e: unknown) => void;
  v: Variable;
  onCopy: (text: string, what: string) => void;
  onEdit: () => void;
}) {
  const [access, setVals] = useState<VariableAccess | null>(null);
  const vals = access?.value;
  useEffect(() => {
    let live = true;
    // any type: the session says whether it holds numbers (an Adjoint, a view, a BitVector do), as for a Board's card
    readVariable(v.name).then(
      (r) => live && setVals(r),
      () => live && setVals(null),
    );
    return () => {
      live = false;
    };
  }, [v]);
  if (access && vals?.kind === "series" && vals.meta)
    return (
      <SeriesInspector
        edit={access.series}
        name={v.name}
        s={vals}
        meta={vals.meta}
        initialSamples={initialSamples}
        onError={onError}
      />
    );
  return (
    <div className="insp">
      <div className="ih">
        <Key size="sm" kind="quiet" onClick={onEdit}>
          Open…
        </Key>
        <Key size="sm" kind="quiet" onClick={() => onCopy(v.summary, "Value")}>
          Copy value
        </Key>
      </div>
      {(vals?.kind === "vector" || vals?.kind === "matrix") && (
        <div className="ivalues">
          <small>{arraySize(vals, v.type)}</small>
          <ValuesTable vals={vals} type={v.type} label={`${v.name}: its values by index`} />
        </div>
      )}
      {vals?.kind === "series" && (
        <div className="iplot">
          <Plot2D
            series={vals.channels.map((c) => {
              const s = finiteSamples(vals.t, c.values);
              return { x: s.times, y: s.values, label: c.label };
            })}
            axes={{
              grid: true,
              xlabel: { text: "t" },
              ...(new Set(vals.channels.map((c) => c.unit)).size === 1 && vals.channels[0].unit
                ? { ylabel: { text: vals.channels[0].unit } }
                : {}),
            }}
          />
        </div>
      )}
      <pre>{v.summary}</pre>
    </div>
  );
}
