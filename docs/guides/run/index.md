# Run scripts

Run a script, a cell or a single expression, stop it, step through it, and use packages, stations and flows.

Every folder has one *session*: a running Julia that keeps your variables from one run to the next, until you restart it. Runs go one after another. Start with {kbd}`F5` for the whole script and {kbd}`Ctrl Enter` for one cell, and try single expressions in the REPL, the panel below the script. When a result is wrong, the debugger stops where you tell it and shows the values there. Julia's own packages come from its package manager. The JulixBase package adds [[concepts/time-series|time series]] and lets a script run a [station](pb:simplicial/index), a model compiled to C++, and the flows that control it.

> [!note] Picture: julix-run-controls
> **Shows:** the foot of the script with the run controls open, and the REPL below them with the output of the last run.
> **State:** `tank.jl` from the page *Getting started with Julix*, run with F5, nothing running now; the run controls opened with Ctrl .
> **Labels:** 1 Run, 2 Run cell, 3 Restart the Julia session, 4 what Julia is doing.
> **Crop:** the last lines of the script, the run controls and the REPL.
> **Alt:** The run controls between a script and the REPL, which shows what the script printed.
> **Caption:** The run controls after a run: 1 runs the script, 2 the cell, 3 restarts Julia, and 4 says what Julia is doing.

## Topics

### Your code

```toctree
[[guides/run/run-code]]
[[guides/run/use-the-repl]]
[[guides/run/stop-or-restart]]
[[guides/run/debug-a-script]]
```

### Packages

```toctree
[[guides/run/use-a-package]]
[[guides/run/install-julixbase]]
```

### Stations and flows

```toctree
[[guides/run/simulate-a-station]]
[[guides/run/run-a-flow]]
```

## Functions

| Function | What it does |
| --- | --- |
| [[reference/functions/clear-clc\|clear, clc]] | Empty the session, or clear the REPL |
| [[reference/functions/station\|Station]] | Load a station package |
| [[reference/functions/simulate\|simulate (station)]] | Run the system of a station from a start state |
| [[reference/functions/simulate-flow\|simulate (flow)]] | Run a flow file with the station it controls |

## Examples

| Example | What it shows |
| --- | --- |
| [[tutorials/find-a-wrong-value\|Find a wrong value]] | A breakpoint, a condition and a watch on a script that gives a wrong result |
| [[tutorials/simulate-and-save\|Simulate a station and keep the results]] | From a station to a figure and a results file |

## Related information

- [[concepts/folder-and-session|The folder and its session]]: when Julia starts, and which files it can reach
- [[concepts/stations-in-julia|Stations in Julia]]: the same model as in Simplicial
- [Runtimes](pb:paperboat/concepts/runtimes): the container Julia runs in
