# Run a script, a cell or a line

Run the whole script for its full result, and only a cell or a line while you work on a part of it. Every run goes to the folder's [[concepts/folder-and-session|session]], a running Julia that keeps your variables until you restart it, so a cell can use what an earlier run made.

## Choose what to run

| Press | What runs |
| --- | --- |
| {kbd}`F5` or {kbd}`Ctrl Shift Enter` | The whole script, from top to bottom |
| {kbd}`Ctrl Enter` | The [[guides/write/split-into-cells\|cell]] the cursor is in |
| {kbd}`Shift Enter` | The selected lines. With nothing selected, the cursor's line; the cursor then goes to the next one |

Julix saves the script first. The **Kernel** menu has the same commands, and so have the *run controls* in the strip below the REPL: point at them, or press {kbd}`Ctrl .`, to open them. To run a script that isn't open, right-click it in **Files** and choose **Run**.

## Read the result

Make a script `level.jl` with two cells, and press {kbd}`F5`:

```julia
## The level over one minute
t = 0:10:60
h = 5 .* (1 .- exp.(-t ./ 14))
println("After a minute: ", round(h[end]; digits = 2), " cm")

## The time to half the level
half = 14 * log(2)
```

The lines that run are outlined. The REPL, the panel below the script, then has a new entry: what ran, what the script printed, and the value of its last line.

```text
run level.jl
After a minute: 4.93 cm
9.704060527839234
```

> [!note] Picture: julix-run-code-after-run
> **Shows:** a script after a run: values at the ends of its lines and the output below.
> **State:** the script `level.jl` of this page in the folder `tank`, run with F5; the run controls closed, so that they show the time of the run.
> **Labels:** 1 the value a line made, 2 the entry of the run in the REPL, 3 the time the run took, in the strip below the REPL.
> **Crop:** the Script and REPL panels, with the strip below them.
> **Alt:** A script with values at the right end of its lines, and its output in the REPL.
> **Caption:** After a run each line that made a value shows it (1). The REPL has the output (2), and the strip below it the time the run took (3).

In the script, each line that made a value shows it at its right end: its number for `half`, and the first four values, `[0.0, 2.55229, 3.80174, 4.4134, …]`, for `h`. Lines inside a loop or a function show nothing, because their variables end with it.

To keep the last value out of the REPL, end the line with a semicolon: `half = 14 * log(2);`.

## Run more than one thing

Runs go one after another. You can start the next one while the first still goes: it waits, and the REPL says *queued*. A run you start before Julia is ready waits in the same way.

## Find the line of an error

When a run fails, the run controls show the line and the error. With `ln(2)` in place of `log(2)` they say:

```text
line 7: UndefVarError: `ln` not defined in `Main.Session`
```

Click the text to go to the line. The REPL has the whole message, with what Julia suggests and the calls that led to the error. If the message doesn't tell you enough, [[guides/run/debug-a-script|stop the script before the line]] and look at its variables.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| **Run** is off | The open file isn't a `.jl` script. Point at the button to read which file is meant. |
| *Julia didn't start* | The notification says why. Press **Retry** or {kbd}`F5`. [Julia didn't start](../../reference/messages.md#julix.msg.julia-not-started) lists the causes. |
| A line shows no value | The line has changed since it ran, the run failed, or there is no room beside the code. Run it again, or give the script more room. |
| The result isn't what the script says | A variable from an earlier run is still there. Run the whole script, or [[guides/run/stop-or-restart\|restart Julia]] first. |

## See also

- **Topics:** [[guides/run/use-the-repl|Try an expression in the REPL]], [[guides/run/stop-or-restart|Stop a run or restart Julia]]
- **Concepts:** [[concepts/cells-and-runs|Cells and runs]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]]
