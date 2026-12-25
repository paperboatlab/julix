# Draw a figure

JulixPlot, the plotting package that comes with Julix, draws lines, points, bars, maps and surfaces. A figure you draw shows in the **Figure** panel, where you can [[guides/see-results/look-at-a-figure|zoom into it and read values]]. The functions follow [Makie](https://docs.makie.org), Julia's best-known plotting package, so its examples help you here too.

## Draw a line

Give `lines` the x and the y values:

```julia
using JulixPlot

t = 0:0.05:10
lines(t, exp.(-t ./ 4) .* cos.(2t))
```

The figure shows because it is the last value of the run. To show one in the middle of a script, write `display(fig)`.

## Add labels and a second line

For more than one line, make the figure and its plot first, and then draw into it:

```julia
fig = Figure()
ax = Axis(fig[1, 1]; title = "A swing that dies away", xlabel = "t (s)", ylabel = "angle (°)")
lines!(ax, t, 20 .* exp.(-t ./ 4) .* cos.(2t); label = "angle")
lines!(ax, t, 20 .* exp.(-t ./ 4); label = "envelope", linestyle = :dash, color = :gray)
axislegend(ax)
fig
```

![A swing that gets smaller, below the dashed line of its envelope](../../shots/julix-draw-a-figure-labels-light.webp)

`Axis(fig[1, 1])` puts a plot, with its axes and labels, in the first row and column of the figure. A function whose name ends in `!` draws into a plot that is there, so every further line is one more `lines!`. `axislegend` makes a legend from the labels. A label alone doesn't show. The legend stands at the top right; where it hides a curve there, give it another place, such as `axislegend(ax; position = :rb)` for the bottom right.

## Put plots below each other

A figure is a grid. `fig[2, 1]` is its second row, `fig[1, 2]` its second column:

```julia
fig = Figure()
above = Axis(fig[1, 1]; ylabel = "x (m)")
below = Axis(fig[2, 1]; xlabel = "t (s)", ylabel = "v (m/s)")
lines!(above, t, 1 .- cos.(t))
lines!(below, t, sin.(t); color = :firebrick)
linkxaxes!(above, below)
hidexdecorations!(above; grid = false)
fig
```

![The position of a mass above its speed, over the same ten seconds](../../shots/julix-draw-a-figure-grid-light.webp)

`linkxaxes!` ties the two time axes together: when you zoom into one plot, the other follows.

## Draw a surface

An `Axis3` holds what has three dimensions. This figure shows a step response for two values of the damping `ζ`, and beside it the same response over all of them:

```julia
function y(t, ζ; ω = 2)
    ωd = ω * sqrt(1 - ζ^2)
    1 - exp(-ζ * ω * t) * (cos(ωd * t) + ζ / sqrt(1 - ζ^2) * sin(ωd * t))
end
ζ = 0.1:0.05:0.9

fig = Figure(size = (900, 400))
ax = Axis(fig[1, 1]; title = "Step response", xlabel = "t (s)", ylabel = "y")
lines!(ax, t, y.(t, 0.2); label = "ζ = 0.2")
lines!(ax, t, y.(t, 0.7); label = "ζ = 0.7")
axislegend(ax; position = :rb)
ax3 = Axis3(fig[1, 2]; xlabel = "t (s)", ylabel = "ζ", zlabel = "y")
surface!(ax3, t, ζ, [y(a, b) for a in t, b in ζ])
fig
```

![Two step responses, and the same response as a surface over time and damping](../../shots/julix-draw-a-figure-surface-light.webp)

## Draw a part from a file

A mesh file, `.stl`, `.obj` or `.ply`, holds the surface of a part as corners and the faces between them. CAD programs and 3D scanners write them. This is a small one: an angle bracket, 60 mm long, 30 mm wide and 40 mm high. Save it as `bracket.obj`:

```text
# an angle bracket, in millimetres
v  0  0  0
v 60  0  0
v 60  0  8
v  8  0  8
v  8  0 40
v  0  0 40
v  0 30  0
v 60 30  0
v 60 30  8
v  8 30  8
v  8 30 40
v  0 30 40
f 1 2 3 4
f 1 4 5 6
f 7 10 9 8
f 7 12 11 10
f 1 7 8 2
f 2 8 9 3
f 3 9 10 4
f 4 10 11 5
f 5 11 12 6
f 6 12 7 1
```

A line with `v` is a corner, with its x, y and z. A line with `f` is a face, with the numbers of its corners. Save this script beside the file and run it:

```julia
using JulixPlot

mesh(load("bracket.obj"))
```

`load` reads the file, and `mesh` draws the part in a plot with three axes, which you [[guides/see-results/look-at-a-figure#turn-a-plot-with-three-axes|turn and zoom]]. Both come with JulixPlot.

> [!note] Picture: julix-draw-a-figure-part
> **Shows:** the bracket as a 3D figure in the panel Figure after a click on `bracket.obj` in Files, and in the REPL the line that drew it.
> **State:** a folder `parts` with `bracket.obj` exactly as printed above, nothing else; a click on `bracket.obj` in Files, then **Start Julia** in the question, and wait until the figure shows.
> **Crop:** Files, the Figure panel and the REPL; the whole window if they can't be joined.
> **Alt:** An angle bracket drawn in three dimensions, with the line that drew it in the REPL.
> **Caption:** A click on `bracket.obj` shows the part, and the REPL has the line that drew it.

To look at a part you need no script: click the file in **Files**, and Julix shows it in the **Figure** panel. The line that it runs stands in the REPL, to copy into a script.

```julia
import JulixPlot; JulixPlot.mesh(JulixPlot.load("./bracket.obj"))
```

Some OBJ files name their materials, in a line that begins with `mtllib`. In your script, write such a file's name with `./` before it, as this line does: `load("./bracket.obj")`. Without it, `load` stops with an error.

## Choose the kind of plot

Each of these also has a form with `!` that draws into a plot.

| Function | What it draws |
| --- | --- |
| `lines`, `scatter`, `scatterlines` | Lines, points, or both |
| `stem`, `stairs` | Samples as stems, or held until the next one |
| `barplot`, `hist` | Bars, or how often values occur |
| `errorbars`, `band` | The error of each point, or the area between two curves |
| `heatmap`, `contour`, `contourf` | A matrix as colours or as level lines |
| `surface`, `wireframe`, `mesh` | Surfaces, in an `Axis3` |
| `hlines`, `vlines`, `text` | Lines across the plot, or words at a point |

For the arguments of a function, press {kbd}`F1` in the script and type its name. For time series and simulation runs, [[reference/functions/lines|lines]] takes the series itself and writes the labels for you.

## Tips

- Names stand in the figure as you write them, also `theta_dot`. For an index, write `xlabel = rich("t", subscript("end"), " (s)")`. For a formula, add the package LaTeXStrings and write `L"\dot{\theta}"`.
- Figures have a white background, in a dark window as well. For dark ones, write `set_theme!(theme_dark())` before you draw.
- `Figure(size = (900, 400))` sets the width and the height, which count when you [[guides/share/save-a-figure|save the figure]]. In the window the figure fills its panel.
- Plots.jl, CairoMakie and any other package that makes SVG or PNG work too. Their figures show as pictures, without zoom and readings.

## See also

- **Topics:** [[guides/see-results/look-at-a-figure|Look at a figure]], [[guides/share/save-a-figure|Save a figure]]
- **Functions:** [[reference/functions/lines|lines, lines!]] for time series and runs
- **Concepts:** [[concepts/from-matlab|Julix for MATLAB users]]
