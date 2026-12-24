# Debug a script

When a script gives a wrong result, stop it on the way and look at its variables there. A *breakpoint* marks the line where a run stops. From there you go on step by step, or until the line comes again.

## Stop at a line

This script, `mean_level.jl`, says that the mean level of a tank is −16.4 cm, which can't be right:

```julia
# The level of a tank in cm, one reading a second
levels = [4.0, 4.5, -99.0, 4.25, 4.25]

function mean_level(levels)
    total, n = 0.0, 0
    for level in levels
        total += level
        n += 1
    end
    total / n
end

mean_level(levels)
```

1. Click beside the number of the line `total += level`, or put the cursor there and press {kbd}`F9`. A dot marks the breakpoint.
2. Press {kbd}`Ctrl F5`, or choose **Start debugging** in the **Kernel** menu.

The run stops before that line, and an arrow takes the place of the dot. The **Workspace** shows its **Debug** tab. Under **Locals** are the variables of the function at this moment: `level` is 4.0, `total` is 0.0 and `n` is 0.

> [!note] Picture: julix-debug-a-script-paused
> **Shows:** a run that waits at a breakpoint.
> **State:** the script `mean_level.jl` of this page in the folder `tank`; a breakpoint on the line `total += level`; started with Ctrl F5 and continued to the third stop; `total / n` added under **Watch**. Files and the Figure panel are closed.
> **Labels:** 1 the arrow at the line that runs next, 2 the buttons that step, in the run controls, 3 Call stack, 4 Locals, 5 Watch, 6 Breakpoints.
> **Crop:** the script with the REPL and the run controls below it, and the Workspace beside them.
> **Alt:** A script stopped at a breakpoint, with the values of its variables in the Debug tab.
> **Caption:** A run waits at the line with the arrow (1). The run controls step on (2), and the **Debug** tab shows where the run is and what the variables hold (3 to 6).

## Follow a value

The mean so far isn't a variable of the script. To see it at every stop, type `total / n` under **Watch** in the **Debug** tab and press {kbd}`Enter`. Then press {kbd}`F5` to go on to the next stop, and again:

| Stop | `level` | `total` | `n` | `total / n` |
| --- | --- | --- | --- | --- |
| 1 | 4.0 | 0.0 | 0 | NaN |
| 2 | 4.5 | 4.0 | 1 | 4.0 |
| 3 | −99.0 | 8.5 | 2 | 4.25 |

At the third stop the mean is still right, and the next reading is −99: the number this sensor writes when it has nothing to say. Press {kbd}`Shift F5` to end the run, and leave such readings out:

```julia
    for level in levels
        level < 0 && continue      # -99 means that there is no reading
        total += level
        n += 1
    end
```

Run the script with {kbd}`F5`. The mean level is 4.25 cm.

## Step through the code

While a run waits, these keys move it on. The run controls have a button for each.

| Key | What it does |
| --- | --- |
| {kbd}`F10` | **Step over**: runs the line and stops at the next one |
| {kbd}`F11` | **Step in**: goes into the function that the line calls |
| {kbd}`Shift F11` | **Step out**: runs to the end of the function and stops in the one that called it |
| {kbd}`F5` | **Continue**: runs to the next breakpoint |
| {kbd}`Shift F5` | **Stop debugging**: ends the run |
| {kbd}`F6` | **Pause**: stops a run that is going, at the line it has reached |

**Call stack** lists the function that waits and the ones that called it. Click one to see its variables, and double-click it to go to its line.

## Stop only when it matters

A loop may go round a thousand times before it goes wrong. Give the breakpoint a condition, and the run passes it until the condition is true. Right-click the dot, choose **Add condition…** and type Julia code, for example `level < 0`. A ring round the dot shows that it has one. In [[tutorials/find-a-wrong-value|Find a wrong value]] a condition finds one wrong step among sixty.

The **Debug** tab lists all breakpoints with their conditions. Clear a breakpoint's box there to turn it off without losing it; its dot is then hollow.

## Tips

- You can add, change and remove breakpoints while the run goes on. It takes them at once.
- A breakpoint belongs to the number of its line. When you add lines above it, set it again.
- Julix keeps your breakpoints and the expressions under **Watch** until you remove them.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| **Start debugging** is off | A debug run is already going, or the open file isn't a `.jl` script. |
| *`clear` not defined* | A debug run doesn't know `clear()` and `clc()`. Put a `#` before them while you debug. |
| The run passes a breakpoint | The line has no code of its own, such as a comment or an `end`, or it is never reached. Only the script you started stops: a file that it includes, and the code of packages, run through. |
| The run passes a breakpoint with a condition | The condition is never true, or it uses a name that doesn't exist at that line. |

## See also

- **Topics:** [[guides/run/run-code|Run a script, a cell or a line]], [[guides/see-results/inspect-a-variable|Look at and change a variable]]
- **Tutorials:** [[tutorials/find-a-wrong-value|Find a wrong value]]
- **Reference:** [[reference/interface#workspace|Workspace]], [[reference/shortcuts|Keyboard shortcuts]]
