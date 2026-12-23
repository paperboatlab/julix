# Functions

The functions you call from a Julix script: `clear` and `clc`, which Julix understands itself, and those of JulixBase, the library for time series, stations and results files. Install JulixBase once before you use it: [Install JulixBase](../../guides/run/install-julixbase.md).

Each function has a page of the same shape: syntax, description, inputs, outputs, an example and related pages.

## Session

```toctree
[[reference/functions/clear-clc|clear, clc: empty the session or clear the REPL]]
```

## Time series

```toctree
[[reference/functions/series|Series: a time series]]
[[reference/functions/evaluate|s(t): the value of a series at a time]]
[[reference/functions/eachsample|eachsample: loop over the samples]]
[[reference/functions/timeinfo|timeinfo, isuniform: facts about the time base]]
[[reference/functions/findtime|findtime: the index of a time]]
[[reference/functions/window|window: the samples between two times]]
[[reference/functions/resample|resample: a series on new times]]
[[reference/functions/synchronize|synchronize: several series on one time base]]
[[reference/functions/vcat|vcat: append series]]
[[reference/functions/arithmetic|Arithmetic on series: operators, broadcasting and units]]
[[reference/functions/events|events, addevent, deleteevent: events on a series]]
[[reference/functions/lines|lines, lines!: plot a series or a run]]
```

## Stations and flows

```toctree
[[reference/functions/station|Station: load a station package]]
[[reference/functions/rhs|rhs, output: the state derivatives and the outputs]]
[[reference/functions/matrices|matrices: A, B, C, D of a linear station]]
[[reference/functions/linearize|linearize: a state-space model at a point]]
[[reference/functions/simulate|simulate: run a station's system]]
[[reference/functions/simulate-flow|simulate with a flow file: run a flow]]
[[reference/functions/system-run|SystemRun: what simulate gives]]
[[reference/functions/flow-run|FlowRun, recorded: what a flow run gives]]
[[reference/functions/set-variable|set_variable!: write a variable into a flow file]]
[[reference/functions/ode-problem|ODEProblem: a station for SciML]]
```

## Results files

```toctree
[[reference/functions/load-results|load_results: read a .pbr file]]
[[reference/functions/results|Results: what load_results gives]]
[[reference/functions/save-results|save_results: write a .pbr file]]
[[reference/functions/results-writer|ResultsWriter: write a .pbr as a run goes]]
[[reference/functions/rewrite-results|rewrite_results: change a file's title or views]]
[[reference/functions/errors|Errors: what the functions throw]]
```

## See also

- [Save results to a file](../../guides/share/save-results.md)
- [Time series](../../concepts/time-series.md)
