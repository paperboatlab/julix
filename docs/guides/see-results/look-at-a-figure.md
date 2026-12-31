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

fig = Figure()
ax = Axis(fig[1, 1]; title = "Pressure over flow", xlabel = "Q (l/min)", ylabel = "p (bar)")
for n in speed
    lines!(ax, Q, pump.(Q, n); label = "pump at $n/min")
end
lines!(ax, Q, pipe.(Q); label = "pipe", color = :black, linestyle = :dash)
ylims!(ax, 0, 6)
axislegend(ax; position = :lt)
display(fig)

## The power that reaches the water
# 1 bar times 1 litre per minute is 1/0.6 W
power = pipe.(flow) .* flow ./ 0.6
barplot(1:3, power; axis = (ylabel = "P (W)", xticks = (1:3, ["$n/min" for n in speed])))
```

The panel shows the last figure of a run. For the first one, click **→ figure** at the end of a line that drew it, or **→ figure 1** in the REPL, which lists the figures of the run below the script's name.

1. Hold {kbd}`Ctrl` and drag a box around the place where the dashed curve crosses the one for 1500 turns per minute. The plot zooms to the box.
2. Click on the crossing. The nearest sample stays marked, and below the plot stand the name of its line and its values: *pump at 1500/min x=18.000 y=1.620*. The pump moves 18 litres a minute, against 1.62 bar.
3. Double-click. The whole plot is back.

{kbd}`Esc`, or the **×** beside the values, lets the marked point go.

## Measure between two points

Press **Measure** (5) below the plot, or {kbd}`C`. Two upright lines appear. Drag the line A to the first crossing and B to the last one, and read below the plot how far they are apart and what every curve does between them.

![A plot with a button for each line above it, two upright lines through two crossings, their values, and a bar of tools below.](../../shots/julix-look-at-a-figure-cursors-light.webp)

*Measuring with A and B. From the slowest to the fastest speed the flow grows by 7.2 l/min, and the pressure in the pipe from 1.04 to 2.33 bar (6).*

`Δx` is the distance from A to B, and `1/Δx` its inverse. When A and B stand on two neighbouring peaks of a swing, `1/Δx` is its frequency.

The top of the panel says which figure you see (1). The buttons beside it bring back the view that the script drew (2), [[guides/share/save-a-figure|save the figure]] (3) and [[guides/organise/delete-figures|clear it]] (4).

## Hide lines and pick a tool

A plot has its controls around the drawing: above it a button for each line of its legend (7), below it a bar of tools. A button bears the name and the colour of its line. A click hides the line, and a second click shows it again. The legend is the one that `axislegend` makes, and the buttons stand in its place. Labels alone make no buttons. Where the panel is too narrow for all of them, a button such as **3 more** opens the others. A low plot, as one of several in a figure can be, has no buttons above it: its legend stands inside the plot, and **More** has the buttons of its lines.

Each tool is a picture. Point at one, and its name and its key show.

| Below the plot | What it does |
| --- | --- |
| **Move** | A drag moves the plot, and the wheel zooms |
| **Zoom** {kbd}`Z` | A drag draws a box to zoom into, as a drag with {kbd}`Ctrl` does |
| **Fit** {kbd}`A` | Shows the whole plot again, as a double click does |
| **Measure** {kbd}`C` | Two lines, A and B, with the differences between them |
| **More** | Shows or hides the grid, as {kbd}`G` does |

The keys belong to the plot you clicked last.

## Turn a plot with three axes

In a plot such as the surface on the page [[guides/see-results/draw-a-figure#draw-a-surface|Draw a figure]], a drag turns the view and the wheel zooms. Click a side of the small cube to look straight at that side. Once you have clicked in the plot, the arrow keys turn it too.

Its bar has **Persp** and **Iso**: in the first, what is farther away is drawn smaller, and in the second, parallel lines stay parallel. Beside them stand the two angles you look from. **Fit** and **More** are as in a flat plot.

| To | In a flat plot | In a plot with three axes |
| --- | --- | --- |
| Move the view | Drag | Drag with the right button |
| Turn it | | Drag, or the arrow keys |
| Zoom | Scroll, or {kbd}`Ctrl` and drag a box | Scroll, or {kbd}`+` and {kbd}`-` |
| Read a point | Click | Click |
| Measure from A to B | **Measure** or {kbd}`C` | |
| Show or hide the grid | **More** or {kbd}`G` | **More** or {kbd}`G` |
| Go back to the script's view | Double-click, **Fit** or {kbd}`A` | Double-click, **Fit** or {kbd}`A` |

## Find an earlier figure

The **Figures** tab of the **Workspace** lists every figure, by the run that drew it, with the newest run first. Click one to show it in the panel. The list outlives the session: the figures of last week are there when you open the folder again, until you [[guides/organise/delete-figures|delete them]].

![The Figures tab with a list of runs and the figures each one drew.](../../shots/julix-look-at-a-figure-list-light.webp)

*The figures of every run (1), newest first. A click on a figure (2) shows it again, and its **×** (3) deletes it.*

{kbd}`Ctrl K` lists them as well, each with its script and the time of the run.

## Tips

- When plots share an axis, moving one moves the other.
- **Reset view** at the top of the panel brings every plot of the figure back at once.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| There is no **Figure** panel | It comes with the first figure. After that, {kbd}`Ctrl Alt F` shows and hides it. |
| The figure doesn't zoom | It is a picture, SVG or PNG, from Plots.jl, CairoMakie or another package. Those show as they came. |
| {kbd}`C`, {kbd}`G` or an arrow key does nothing | The keys belong to the plot you clicked last. Click the plot first. |
| A line has no button above the plot | The plot has no legend, or the line has no name. Give the line a `label`, and call `axislegend(ax)`. A low plot has its buttons in **More**. |

## See also

- **Topics:** [[guides/see-results/draw-a-figure|Draw a figure]], [[guides/share/save-a-figure|Save a figure]], [[guides/see-results/build-a-board|Build a Board of results]]
- **Concepts:** [[concepts/figures|Figures]]
