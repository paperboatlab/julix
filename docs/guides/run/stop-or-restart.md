# Stop a run or restart Julia

Stop a run that takes too long or goes the wrong way: what it has made so far stays. Restart Julia when you want to begin with an empty session, for example to check that a script works by itself.

## Stop a run

1. Point at the *run controls* in the strip below the REPL, or press {kbd}`Ctrl .`.
2. Press **Interrupt**.

This script takes about ten seconds, so you have time to try it:

```julia
## Fill times of ten tanks
times = Float64[]
for τ in 5:5:50
    sleep(1)                # in place of a long calculation
    push!(times, τ * log(20))
    println("τ = $τ s: 95 % full after $(round(times[end]; digits = 1)) s")
end
```

> [!note] Picture: julix-stop-or-restart-controls
> **Shows:** the run controls while a run goes on.
> **State:** the script of this page as `slow.jl` in the folder `tank`, running for about four seconds; the run controls opened with Ctrl .
> **Labels:** 1 Interrupt, 2 the time the run has taken, 3 Restart the Julia session, 4 the word that says what Julia is doing.
> **Crop:** the REPL panel with the run controls in the strip below it.
> **Alt:** The run controls with Interrupt, a running time and the word Running.
> **Caption:** The run controls during a run: **Interrupt** (1), the time so far (2), **Restart the Julia session** (3) and what Julia is doing (4).

Stopped after three tanks, the script leaves this in the REPL:

```text
run slow.jl
τ = 5 s: 95 % full after 15.0 s
τ = 10 s: 95 % full after 30.0 s
τ = 15 s: 95 % full after 44.9 s
InterruptException: interrupted
```

`times` keeps its three values, and the session is ready for the next run. {menu}`Kernel > Interrupt` and {kbd}`Ctrl C` in the REPL's line stop a run too.

## Restart Julia

Press **Restart the Julia session** in the run controls, or choose it in the **Kernel** menu. Julia ends and starts again. All variables, functions and loaded packages are gone. Your files, the figures and the [[concepts/boards|Boards]] stay.

You need a restart after a package was updated, because Julia keeps the version it has loaded until it ends. The notification about the update offers **Restart session**.

## Empty the session without a restart

Write `clear()` on a line of its own at the start of the script:

```julia
clear()

## Fit the model
```

Each run of the script then begins with an empty session, as if Julia had just started. It is much faster than a restart, because Julia keeps running. It also helps when you have changed the fields of a `struct`, which Julia refuses with *invalid redefinition of type* as long as the old one is there.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The variables are gone after **Interrupt** | Julia didn't answer within three seconds, for example inside a C library. Julix then restarts it. |
| A restart takes long | Julia loads its packages again. The run controls say *Starting* until it is ready, and a run you start meanwhile waits. |

## See also

- **Topics:** [[guides/run/run-code|Run a script, a cell or a line]]
- **Functions:** [[reference/functions/clear-clc|clear, clc]]
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
