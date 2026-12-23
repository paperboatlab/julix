# Clean a measured signal

In this tutorial you make a noisy signal as a time series, cut and resample it, and save it with its unit.

## What you need

A folder of your own and [JulixBase](../guides/run/install-julixbase.md). JulixPlot comes with Julix.

## 1. Make the signal

Make a script `signal.jl` and type this cell:

```julia
## Signal
using JulixBase, JulixPlot
t = 0:0.01:5
y = @. 1 - exp(-t) + 0.02 * sin(37t)
raw = Series(t, y; name = "level", unit = "m")
```

Press {kbd}`Ctrl Enter`. In the **Workspace**, click `raw`: the graph shows the step with ripple.

## 2. Mark the start and cut

```julia
## Cut
addevent!(raw, 0.5, "valve open")
cut = window(raw, 0.5, 4; exact = true)
```

Run the cell. `cut` starts at 0.5 s and keeps the event.

## 3. Resample and plot

```julia
## Resample
slow = resample(cut; dt = 0.1)
lines(slow)
```

Run the cell. The **Figure** panel shows the line.

## 4. Save it

```julia
## Save
save_results("level.pbr", slow; title = "Tank level")
```

Run the cell. `level.pbr` appears in **Files**.

## 5. Read it back

```julia
## Read
r = load_results("level.pbr")
keys(r)
r["level"]
```

## What you have

A cleaned signal with its name and unit in a file that every Paperboat app reads.

> [!note] Picture: julix-measured-signal-result
> **Shows:** the figure of the raw and the cleaned signal, and the cleaned series open in the Workspace.
> **State:** the script `signal.jl` of this page, all cells run; the row `slow` open in **Variables** on its **Graph** tab.
> **Crop:** the Figure panel and the Workspace, side by side.
> **Alt:** A noisy signal and its cleaned version in one figure, and the graph of the cleaned series beside it.
> **Caption:** The result: the measured level, and the same signal cleaned and put on an even time grid.

## See also

- [Time series](../concepts/time-series.md)
- [window](../reference/functions/window.md)
