# Find a wrong value

![The way of a ship that turns around, as points, with one line that has a hook in it and one that follows the points](../shots/julix-find-a-wrong-value-result-light.webp)

*The way of a ship, worked out from its compass, before and after the repair.*

A script smooths the readings of a ship's compass, and the result is wrong, though Julia reports no error. You stop the script exactly where it goes wrong, see why, and try the repair before you write it. This takes about fifteen minutes.

## Type the script

Open an empty folder, for example `ship`. Press {kbd}`Ctrl N`, type the name `compass.jl`, press **Create**, and replace the text in the script with this:

```julia
## A ship turns around, from west over north to east
# What its compass says, in degrees, once a second
k = 0:59
measured = mod.(275 .+ 3 .* k .+ 4 .* sin.(2 .* k), 360)

## Smooth the readings
# Every second the heading goes a third of the way to the new reading
function smooth(measured; gain = 1 / 3)
    heading = measured[1]
    out = [heading]
    for reading in measured[2:end]
        gap = reading - heading
        heading += gain * gap
        push!(out, heading)
    end
    out
end
smoothed = smooth(measured)

## The way it went, at 5 m/s
using JulixPlot
east(heading) = 5 * cumsum(sind.(heading))
north(heading) = 5 * cumsum(cosd.(heading))

fig = Figure(size = (640, 400))
ax = Axis(fig[1, 1]; xlabel = "east (m)", ylabel = "north (m)")
scatter!(ax, east(measured), north(measured); label = "compass")
lines!(ax, east(smoothed), north(smoothed); label = "smoothed")
axislegend(ax; position = :rc)
fig
```

A compass counts from 0 at north over 90 at east to 360, which is north again. The readings go up and down by some degrees, because the ship rolls. `smooth` evens them out: it keeps a heading, and moves it a third of the way to each new reading.

Press {kbd}`F5`.

![The compass gives a smooth turn, and the line leaves it with a hook in the middle](../shots/julix-find-a-wrong-value-wrong-light.webp)

The line stays close to the points until the ship heads north. There it makes a hook, and never comes back to them. Keep this result, to compare it with the right one later. Click into the [[guides/run/use-the-repl|REPL]] below the script, type this line and press {kbd}`Enter`:

```julia
wrong = smoothed
```

## Stop in the loop

Put the cursor on the line `heading += gain * gap` and press {kbd}`F9`. A dot beside the line marks a [[guides/run/debug-a-script|breakpoint]], where the run stops. Press {kbd}`Ctrl F5` to start debugging.

The script waits before the line, and under **Locals** in the **Workspace** you see the variables of `smooth` at this moment. The heading is 275, the first reading is 281.6, and the gap between them is 6.6 degrees. That is right. Press {kbd}`F5` to go on to the next stop, which is right as well.

## Stop only where it goes wrong

The loop goes round 59 times, and most of them are fine. Let the breakpoint pick the one that isn't: no ship turns by more than half a circle in a second.

1. Right-click the arrow, which stands in the place of the dot while the run waits, and choose **Add condition…**.
2. Type `abs(gap) > 180` and press **Add**.
3. Press {kbd}`F5`.

The run goes on and stops once more, at the first gap for which the condition is true:

| Under **Locals** | Rounded value |
| --- | --- |
| `heading` | 352.2 |
| `reading` | 6.0 |
| `gap` | −346.2 |

> [!note] Picture: julix-find-a-wrong-value-paused
> **Shows:** the script waiting in the step where the wrong value appears.
> **State:** the script `compass.jl` of this page in the folder `ship`, stopped by the breakpoint with the condition `abs(gap) > 180`; `rem(gap, 360, RoundNearest)` added under **Watch**. Files and the Figure panel are closed.
> **Labels:** 1 the breakpoint with a condition and the arrow, 2 the wrong value in Locals, 3 the watched expression.
> **Crop:** the script and the Workspace beside it.
> **Alt:** A script stopped at a breakpoint, with the wrong value in the list of local variables.
> **Caption:** The run waits where the value goes wrong (1). **Locals** shows the wrong gap (2), and **Watch** the right one (3).

Here is the reason. The ship has gone past north, from 352 to 6 degrees, a turn of 14 degrees to the right. The subtraction knows nothing of the circle and gives 346 degrees to the left. So the heading starts to go all the way round, over west, south and east.

## Try the repair where the run waits

Julia can take the remainder of a division so that it lies between −180 and 180. In the **Debug** tab, type this under **Watch** and press {kbd}`Enter`:

```julia
rem(gap, 360, RoundNearest)
```

It shows 13.8, the short way round. An expression under **Watch** is worked out with the values at the stop, so you can try a repair there until it gives the right number.

## Correct the script

Press {kbd}`Shift F5` to end the run, and {kbd}`F9` on the line to take the breakpoint away. In the second cell, change the two lines that work with the gap. The heading also has to stay between 0 and 360:

```julia
## Smooth the readings
# Every second the heading goes a third of the way to the new reading
function smooth(measured; gain = 1 / 3)
    heading = measured[1]
    out = [heading]
    for reading in measured[2:end]
        gap = rem(reading - heading, 360, RoundNearest)
        heading = mod(heading + gain * gap, 360)
        push!(out, heading)
    end
    out
end
smoothed = smooth(measured)
```

Add a cell at the end that draws the wrong result and the right one:

```julia
## Before and after
fig = Figure(size = (640, 400))
ax = Axis(fig[1, 1]; xlabel = "east (m)", ylabel = "north (m)")
scatter!(ax, east(measured), north(measured); label = "compass")
lines!(ax, east(wrong), north(wrong); label = "before", linestyle = :dash)
lines!(ax, east(smoothed), north(smoothed); label = "after")
axislegend(ax; position = :rc)
fig
```

Press {kbd}`F5`. The last figure is the one at the top of this page. The hook is gone. The smoothed way still runs some metres beside the points, because a smoothed heading always comes a little late. That is the price of smoothing, and no fault of the script.

## See also

- **Topics:** [[guides/run/debug-a-script|Debug a script]], [[guides/run/use-the-repl|Try an expression in the REPL]]
- **Concepts:** [[concepts/cells-and-runs|Cells and runs]], [[concepts/folder-and-session|The folder and its session]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]]
