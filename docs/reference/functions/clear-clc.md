# clear, clc

Empty the session, or clear the REPL, from a script.

## Syntax

```julia
clear()
clc()
```

## Description

`clear()` empties the [[concepts/folder-and-session|session]]: all variables, functions and types of earlier runs are gone, and so is what `using` brought in. Julia goes on running, so it is much faster than a restart. The lines after it run as if Julia had just started.

`clc()` takes the output of all earlier runs out of the **REPL**. The variables stay.

Julix reads both in the text of the script, so they need no package. Each has to stand alone on its line, at the start of the line. A comment may follow.

## Examples

### Start a script from an empty session

This script forgets to set `tau`. As long as an earlier run left a `tau` in the session, it works, and nobody sees the mistake. With `clear()` at the top, the first run finds it:

```julia
clear()
K = 4.97                       # cm
h = K * (1 - exp(-60 / tau))
```

```text
UndefVarError: `tau` not defined in `Main.Session`
```

### Keep the REPL to one run

Put both at the top of a script that prints a lot, and the **REPL** has the output of the latest run only:

```julia
clc()
clear()

for K in (4.5, 5.0, 5.5)
    println("K = ", K, " cm")
end
```

```text
K = 4.5 cm
K = 5.0 cm
K = 5.5 cm
```

## Tips

- `clear()` empties everything. To free the memory of one large variable, write `raw = nothing`.
- Figures, files, Boards and breakpoints stay.
- In a [[guides/run/debug-a-script|debug run]] the two do the same, and breakpoints work on both sides of them.
- Load your packages after `clear()`, because the names they brought are gone too. The second `using` takes no time.

## See also

- **Topics:** [[guides/run/stop-or-restart|Stop a run or restart Julia]], [[guides/run/use-the-repl|Try an expression in the REPL]]
- **Concepts:** [[concepts/cells-and-runs|Cells and runs]]
