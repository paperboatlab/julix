# Functions

The functions that you call in a script. `clear` and `clc` belong to Julix itself. All others come from JulixBase, the Julia package for time series, stations and results files. It [[guides/run/use-a-package#packages-that-come-with-julix|comes with Julix]]: write `using JulixBase` at the top of the script. A name that begins with `JulixBase.` is always written with this prefix.

For the functions of Julia and of other packages press {kbd}`F1` in the script and type the name.

### Session

```toctree hidden
[[reference/functions/clear-clc]]
```

| Function | Description |
| --- | --- |
| [[reference/functions/clear-clc\|clear, clc]] | Empty the session, or clear the REPL |

### Create and read series

```toctree hidden
[[reference/functions/series]]
[[reference/functions/evaluate]]
[[reference/functions/timeinfo]]
[[reference/functions/findtime]]
[[reference/functions/eachsample]]
```

| Function | Description |
| --- | --- |
| [[reference/functions/series\|Series]] | Make a time series from times and values |
| [[reference/functions/evaluate\|s(t)]] | Read the value of a series at any time |
| [[reference/functions/timeinfo\|timeinfo, isuniform]] | Read the start, the end and the number of samples, and whether the steps are even |
| [[reference/functions/findtime\|findtime]] | Find the sample that belongs to a time |
| [[reference/functions/eachsample\|eachsample]] | Go through the samples in a loop |

### Work with series

```toctree hidden
[[reference/functions/window]]
[[reference/functions/resample]]
[[reference/functions/synchronize]]
[[reference/functions/vcat]]
[[reference/functions/arithmetic]]
[[reference/functions/events]]
[[reference/functions/lines]]
```

| Function | Description |
| --- | --- |
| [[reference/functions/window\|window]] | Take the part between two times |
| [[reference/functions/resample\|resample]] | Read a series at other times |
| [[reference/functions/synchronize\|synchronize]] | Put several series on the same times |
| [[reference/functions/vcat\|vcat]] | Join series that follow each other |
| [[reference/functions/arithmetic\|Arithmetic on series]] | Compute with whole series and their units |
| [[reference/functions/events\|events, addevent, deleteevent]] | Mark what happened, and when |
| [[reference/functions/lines\|lines, lines!]] | Plot a series or the outputs of a run |

### Stations and flows

```toctree hidden
[[reference/functions/station]]
[[reference/functions/simulate]]
[[reference/functions/simulate-flow]]
[[reference/functions/system-run]]
[[reference/functions/flow-run]]
[[reference/functions/set-variable]]
[[reference/functions/rhs]]
[[reference/functions/linearize]]
[[reference/functions/matrices]]
[[reference/functions/ode-problem]]
```

| Function | Description |
| --- | --- |
| [[reference/functions/station\|Station]] | Load a compiled model from a `.pst` file |
| [[reference/functions/simulate\|simulate (station)]] | Run the model of a station with your own inputs |
| [[reference/functions/simulate-flow\|simulate (flow)]] | Run a flow with the station it was made for |
| [[reference/functions/system-run\|SystemRun]] | The result of a run of a station |
| [[reference/functions/flow-run\|FlowRun, recorded]] | The result of a run of a flow |
| [[reference/functions/set-variable\|set_variable!]] | Write a new value into a flow file |
| [[reference/functions/rhs\|rhs, output]] | Compute the derivatives or the outputs at one point |
| [[reference/functions/linearize\|linearize]] | Get the linear model close to a state |
| [[reference/functions/matrices\|matrices]] | Read A, B, C and D of a linear station |
| [[reference/functions/ode-problem\|ODEProblem]] | Give a station to the SciML solvers |

### Results files

```toctree hidden
[[reference/functions/save-results]]
[[reference/functions/load-results]]
[[reference/functions/results]]
[[reference/functions/results-writer]]
[[reference/functions/rewrite-results]]
[[reference/functions/errors]]
```

| Function | Description |
| --- | --- |
| [[reference/functions/save-results\|save_results]] | Write series, a table or a run to a results file |
| [[reference/functions/load-results\|load_results]] | Read a results file with all its signals |
| [[reference/functions/results\|Results]] | What a results file holds |
| [[reference/functions/results-writer\|ResultsWriter]] | Write a results file row by row, while a calculation goes on |
| [[reference/functions/rewrite-results\|rewrite_results]] | Change the title, description or views of a results file |
| [[reference/functions/errors\|Errors]] | What the functions throw, and how a script goes on |

## See also

- **Concepts:** [[concepts/time-series|Time series]], [[concepts/stations-in-julia|Stations in Julia]]
- **Topics:** [[guides/run/use-a-package|Use a Julia package]], [[guides/share/save-results|Save results]], [[guides/run/simulate-a-station|Simulate a station]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]], [[tutorials/simulate-and-save|Simulate a station and keep the results]]
