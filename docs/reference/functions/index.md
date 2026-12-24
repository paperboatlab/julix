# Functions

The functions that you call in a script. `clear` and `clc` belong to Julix itself. All others come from JulixBase, the Julia package for time series, stations and results files: [[guides/run/install-julixbase|install it]] once, and write `using JulixBase` at the top of the script. A name that begins with `JulixBase.` is always written with this prefix.

For the functions of Julia and of other packages press {kbd}`F1` in the script and type the name.

### Session

```toctree
[[reference/functions/clear-clc|clear, clc: empty the session, or clear the REPL]]
```

### Create and read series

```toctree
[[reference/functions/series|Series: values with the times they belong to]]
[[reference/functions/evaluate|s(t): the value of a series at any time]]
[[reference/functions/timeinfo|timeinfo, isuniform: start, end, number of samples, even steps or not]]
[[reference/functions/findtime|findtime: the sample that belongs to a time]]
[[reference/functions/eachsample|eachsample: a loop over the samples]]
```

### Work with series

```toctree
[[reference/functions/window|window: the part between two times]]
[[reference/functions/resample|resample: a series at other times]]
[[reference/functions/synchronize|synchronize: several series on the same times]]
[[reference/functions/vcat|vcat: series that follow each other]]
[[reference/functions/arithmetic|Arithmetic on series: sums, factors and any function, with units]]
[[reference/functions/events|events, addevent, deleteevent: marks for what happened]]
[[reference/functions/lines|lines, lines!: the curve of a series or a run]]
```

### Stations and flows

```toctree
[[reference/functions/station|Station: a compiled model from a .pst file]]
[[reference/functions/simulate|simulate (station): a run with inputs from Julia]]
[[reference/functions/simulate-flow|simulate (flow): a run of a flow on its station]]
[[reference/functions/system-run|SystemRun: the result of a run of a station]]
[[reference/functions/flow-run|FlowRun, recorded: the result of a run of a flow]]
[[reference/functions/set-variable|set_variable!: a new value in a flow file]]
[[reference/functions/rhs|rhs, output: the derivatives or the outputs at one point]]
[[reference/functions/linearize|linearize: the linear model close to a state]]
[[reference/functions/matrices|matrices: A, B, C and D of a linear station]]
[[reference/functions/ode-problem|ODEProblem: a station for the SciML solvers]]
```

### Results files

```toctree
[[reference/functions/save-results|save_results: series, a table or a run to a file]]
[[reference/functions/load-results|load_results: a file with all its signals]]
[[reference/functions/results|Results: what a results file holds]]
[[reference/functions/results-writer|ResultsWriter: a file written row by row]]
[[reference/functions/rewrite-results|rewrite_results: another title or description]]
[[reference/functions/errors|Errors: what the functions throw]]
```

## See also

- **Concepts:** [[concepts/time-series|Time series]], [[concepts/stations-in-julia|Stations in Julia]]
- **Topics:** [[guides/run/install-julixbase|Install JulixBase]], [[guides/share/save-results|Save results]], [[guides/run/simulate-a-station|Simulate a station]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]], [[tutorials/simulate-and-save|Simulate a station and keep the results]]
