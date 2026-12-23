# Look at a figure

When a run draws a figure, the **Figure** panel opens beside the script and shows it. There you zoom in, read values off a curve, and measure between two points. Only your view changes; the figure stays as the script drew it.

## Read a value off a curve

A pump gives less pressure as the flow grows, and a pipe takes more. The water flows at the point where the two curves cross. This script draws them for three speeds of the pump, and then a second figure with the power:

```julia
## The flow of a pump
# Litres per minute at three speeds, in turns per minute
speed = [1200, 1500, 1800]
flow = 0.012 .* speed

## Where the pump and the pipe meet
# Pressure in bar over the flow Q in litres per minute
using JulixPlot
Q = 0:0.3:30
pump(Q, n) = 2.43 * (n / 1500)^2 - 0.0025Q^2
pipe(Q) = 0.005Q^2

fig = Figure(size = (800, 450))
ax = Axis(fig[1, 1]; title = "Pressure over flow", xlabel = "Q (l/min)", ylabel = "p (bar)")
for n in speed
    lines!(ax, Q, pump.(Q, n); label = "pump at $n/min")
end
lines!(ax, Q, pipe.(Q); label = "pipe", color = :black, linestyle = :dash)
ylims!(ax, 0, 4)
Legend(fig[1, 2], ax)
display(fig)

## The power that reaches the water
# 1 bar times 1 litre per minute is 1/0.6 W
power = pipe.(flow) .* flow ./ 0.6
barplot(1:3, power; axis = (ylabel = "P (W)", xticks = (1:3, ["$n/min" for n in speed])))
```

The panel shows the last figure of a run. For the first one, click **→ figure 1** in the REPL, which lists the figures of the run below the script's name.

1. Hold {kbd}`Ctrl` and drag a box around the place where the dashed curve crosses the one for 1500 turns per minute. The plot zooms to the box.
2. Click on the crossing. The nearest sample stays marked, and its values stand below the plot: `x=18.000` and `y=1.620`. The pump moves 18 litres a minute, against 1.62 bar.
3. Double-click. The whole plot is back.

{kbd}`Esc` lets the marked point go.

## Measure between two points

Press **A/B** below the plot, or {kbd}`C`. Two upright lines appear. Drag the line A to the first crossing and B to the last one, and read below the plot how far they are apart and what every curve does between them.

> [!note] Picture: julix-look-at-a-figure-cursors
> **Shows:** the Figure panel while two points of a plot are measured.
> **State:** the script of this page as `pump.jl` in the folder `tank`, run; Figure 1 shown; **A/B** pressed, the line A dragged to the crossing at Q = 14.4 and B to the one at Q = 21.6.
> **Labels:** 1 the figure's number and its script, 2 Reset view, 3 Save the figure…, 4 Clear figure, 5 the tools with A/B on, 6 the readings at A and B.
> **Crop:** the Figure panel.
> **Alt:** Three falling curves and a rising dashed one, with two upright lines through two of the crossings.
> **Caption:** Measuring with A and B. From the slowest to the fastest speed the flow grows by 7.2 l/min, and the pressure in the pipe from 1.04 to 2.33 bar (6).

`Δx` is the distance from A to B, and `1/Δx` its inverse. When A and B stand on two neighbouring peaks of a swing, `1/Δx` is its frequency.

## Turn a plot with three axes

In a plot such as the surface on the page [[guides/see-results/draw-a-figure#draw-a-surface|Draw a figure]], a drag turns the view and the wheel zooms. Click a side of the small cube to look straight at that side.

| To | In a flat plot | In a plot with three axes |
| --- | --- | --- |
| Move the view | Drag | Drag with the right button |
| Turn it | | Drag |
| Zoom | Scroll, or {kbd}`Ctrl` and drag a box | Scroll |
| Read a point | Click | Click |
| Measure from A to B | {kbd}`C` | |
| Show or hide the grid | {kbd}`G` | **Grid** |
| Go back to the script's view | Double-click, or {kbd}`A` | **⌂** |

## Find an earlier figure

The **Figures** tab of the **Workspace** lists every figure, by the run that drew it, with the newest run first. Click one to show it in the panel. The list outlives the session: the figures of last week are there when you open the folder again, until you [[guides/organise/delete-figures|delete them]].

> [!note] Picture: julix-look-at-a-figure-list
> **Shows:** the Figures tab with the figures of several runs.
> **State:** `tank.jl` from the page *Getting started with Julix* run with F5, then its last cell run with Ctrl Enter, then the script of this page run as `pump.jl`; the tab **Figures**, the pointer on a figure of the older run so that its × shows.
> **Labels:** 1 a run with its time, 2 a figure of it, 3 the × that deletes it.
> **Crop:** the Workspace panel.
> **Alt:** The Figures tab with a list of runs and the figures each one drew.
> **Caption:** The figures of every run, newest first. A click shows a figure again.

{kbd}`Ctrl K` lists them as well, each with its script and the time of the run.

## Tips

- In a legend inside a plot, a click on a name hides its line, and a second click shows it again.
- When plots share an axis, moving one moves the other.
- **Reset view** at the top of the panel brings every plot of the figure back at once.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| There is no **Figure** panel | It comes with the first figure. After that, {kbd}`Ctrl Alt F` shows and hides it. |
| The figure doesn't zoom | It is a picture, SVG or PNG, from Plots.jl, CairoMakie or another package. Those show as they came. |
| {kbd}`C` or {kbd}`G` does nothing | The keys belong to the plot you clicked last. Click the plot first. |

## See also

- **Topics:** [[guides/see-results/draw-a-figure|Draw a figure]], [[guides/share/save-a-figure|Save a figure]], [[guides/see-results/build-a-board|Build a Board of results]]
- **Concepts:** [[concepts/figures|Figures]]
