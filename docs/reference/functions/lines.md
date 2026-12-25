# lines, lines!

Draw a series or the run of a station.

## Syntax

```julia
fig = lines(s)
fig = lines(s; figure, axis, …)
lines!(ax, s; …)

fig = lines(r)
fig = lines(r; names)
lines!(ax, r, name)
```

## Description

`fig = lines(s)` draws the [[concepts/time-series|series]] `s` over its times. The name and the unit stand at the axis. How it is drawn follows from the interpolation: a line for `:linear`, steps for `:hold`, and points for `:none`. A series with several channels has a line for each, and an event is a short mark at the bottom.

`fig = lines(s; figure, axis, …)` also sets the size of the figure, the title and the look of the line.

`lines!(ax, s)` draws the series into an axis that is there already, for example beside another one.

`fig = lines(r)` draws each output of a [[reference/functions/system-run|SystemRun]], or each recorded signal of a [[reference/functions/flow-run|FlowRun]], in an axis of its own. The axes stand under each other.

`fig = lines(r; names)` draws only these. `lines!(ax, r, name)` draws one of them into an axis of yours.

`lines` comes from the package JulixPlot, so load both packages: `using JulixBase, JulixPlot`.

## Examples

### Draw a setpoint and what became of it

The setpoint of a tank jumps, and the level follows. Put both into one axis:

```julia
using JulixBase, JulixPlot
setpoint = Series([0, 10, 60], [2.0, 5.0, 5.0];
    name = "setpoint", unit = "cm", interpolation = :hold)
t = 0:0.5:60
level = Series(t, [x < 10 ? 2.0 : 5 - 3exp(-(x - 10) / 8) for x in t]; name = "level", unit = "cm")

fig = Figure()
ax = Axis(fig[1, 1]; title = "Tank", ylabel = "cm")
lines!(ax, level)
lines!(ax, setpoint; linestyle = :dash)
axislegend(ax; position = :rb)
fig
```

![The level of a tank follows a setpoint that jumps from two to five centimetres after ten seconds](../../../shots/julix-lines-setpoint-light.webp)

The setpoint is drawn in steps, because the series has `interpolation = :hold`.

### Draw the outputs of a station

This runs a pole on a cart, and draws two of its four outputs. [[guides/run/simulate-a-station|Simulate a station]] says where `cart-pole.pst` comes from.

```julia
st = Station("cart-pole.pst")
push = (t = [0, 0.2], u = [2.4, 0.0], interpolation = :hold)
r = simulate(st; u = push, duration = 3)
lines(r; names = ["x", "theta"])
```

![The position of the cart, which rolls away, and the angle of the pole, which stays near zero for a while and then falls](../../../shots/julix-simulate-a-station-push-light.webp)

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series. |
| `r` | [[reference/functions/system-run\|SystemRun]] or [[reference/functions/flow-run\|FlowRun]] | What `simulate` gave. |
| `ax` | `Axis` | An axis of a JulixPlot figure. |
| `name` | text | One output, or one recorded signal. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `names` | vector of texts | all that are numbers | Which outputs or signals of a run to draw. |
| `figure` | named tuple | | Options of the figure, such as `(size = (700, 300),)`. For a series. |
| `axis` | named tuple | | Options of the axis, such as `(title = "Tank",)`. For a series. |
| `color`, `linewidth`, `linestyle`, `label`, … | as in JulixPlot | | The look of the line. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `fig` | `Figure` | The figure. As the last value of a run it appears in the **Figure** panel. |

`lines!` gives the plot that it added to the axis.

## Tips

- A run that was driven by a Julia function says *not guaranteed* in its title. [[concepts/stations-in-julia#when-the-numbers-are-the-same|Stations in Julia]] explains why.
- `lines` makes no legend. To name the lines of a series with several channels, or its events, draw with `lines!` into an axis and call `axislegend(ax)`.
- To draw plain vectors, call `lines(t, y)` of JulixPlot: see [[guides/see-results/draw-a-figure|Draw a figure]].

## See also

- **Topics:** [[guides/see-results/draw-a-figure|Draw a figure]], [[guides/see-results/look-at-a-figure|Look at a figure]], [[guides/share/save-a-figure|Save a figure]]
- **Functions:** [[reference/functions/series|Series]], [[reference/functions/simulate|simulate (station)]], [[reference/functions/simulate-flow|simulate (flow)]]
