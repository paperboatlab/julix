# Run scripts

Run a script, a cell or a single expression, stop it, step through it, and use packages, stations and flows.

Every folder has one *session*: a running Julia that keeps your variables from one run to the next, until you restart it. Runs go one after another. Start with {kbd}`F5` for the whole script and {kbd}`Ctrl Enter` for one cell, and try single expressions in the REPL, the panel below the script. When a result is wrong, the debugger stops where you tell it and shows the values there. You add a package for Julia once, and the scripts of every folder can use it. The package JulixBase adds [[concepts/time-series|time series]] and lets a script run a [station](pb:simplicial/index), a compiled model, and the flows that control it.

> [!note] Picture: julix-run-controls
> **Shows:** the REPL with the output of the last run, and the run controls open in the strip below it.
> **State:** `tank.jl` from the page *Getting started with Julix*, run with F5, nothing running now; the run controls opened with Ctrl .
> **Labels:** 1 Run, 2 Run cell, 3 Restart the Julia session, 4 what Julia is doing.
> **Crop:** the REPL panel with the strip below it.
> **Alt:** The run controls below the REPL, which shows what the script printed.
> **Caption:** The run controls after a run: **Run** for the script (1), **Run cell** (2), **Restart the Julia session** (3), and what Julia is doing (4).

## Topics

### Your code

```toctree hidden
[[guides/run/run-code]]
[[guides/run/use-the-repl]]
[[guides/run/stop-or-restart]]
[[guides/run/debug-a-script]]
```

- [[guides/run/run-code|Run a script, a cell or a line]]: choose how much to run, read the result, and find the line of an error
- [[guides/run/use-the-repl|Try an expression in the REPL]]: look at a value or try a function without touching the script
- [[guides/run/stop-or-restart|Stop a run or restart Julia]]: end a run that takes too long, or begin with an empty session
- [[guides/run/debug-a-script|Debug a script]]: stop at a line, look at the variables there, and go on step by step

### Packages

```toctree hidden
[[guides/run/use-a-package]]
[[guides/run/install-julixbase]]
```

- [[guides/run/use-a-package|Use a Julia package]]: get tables, solvers and more, once for all your folders
- [[guides/run/install-julixbase|Install JulixBase]]: get the library for time series, stations and results files

### Stations and flows

```toctree hidden
[[guides/run/simulate-a-station]]
[[guides/run/run-a-flow]]
```

- [[guides/run/simulate-a-station|Simulate a station]]: run a compiled model with your own inputs and parameters
- [[guides/run/run-a-flow|Run a flow on a station]]: run a block diagram from Simplicial with your own values and signals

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
| [[tutorials/find-a-wrong-value\|Find a wrong value]] | A breakpoint with a condition finds why a compass goes wrong at north |
| [[tutorials/simulate-and-save\|Simulate a station and keep the results]] | From a station to a figure and a results file |

## Related information

- [[concepts/folder-and-session|The folder and its session]]: when Julia starts, and which files it can reach
- [[concepts/stations-in-julia|Stations in Julia]]: the same model as in Simplicial
- [Runtimes](pb:paperboat/concepts/runtimes): the container Julia runs in
