# Figures

A figure is anything that your code shows as a picture. Julix doesn't open a window for each one: it keeps all figures, under the run that drew them, and shows you one at a time. So twenty plots stay in order, and the plot of yesterday is a click away.

## When a figure appears

A run shows a figure when it is the last value of the run, or when you call `display`:

```julia
using JulixPlot
t = 0:0.1:10

level = lines(t, 5 .* (1 .- exp.(-t ./ 2)))
display(level)      # Figure 1

flow = lines(t, 5 ./ 2 .* exp.(-t ./ 2))
flow                # Figure 2, as the last value of the run
```

A figure that is only assigned, with something else at the end, isn't shown. In a loop, call `display` for each one.

![[diagrams/figures-1.diagram.svg]]

*What you can do with the figure of a run. Each step is up to you. Julix keeps the figure in any case.*

The figures of a run have the numbers 1, 2, 3, and the next run starts at 1 again. The **Figure** panel shows the last figure of the last run. The **Figures** tab of the **Workspace** lists the others by run, with the script's name and the time.

## Live figures and pictures

What you can do with a figure depends on the package that drew it:

| | JulixPlot | Plots.jl, CairoMakie and others |
| --- | --- | --- |
| What Julix gets | A description of the plot | A finished picture, SVG or PNG |
| Zoom, read values, measure, turn | yes | no |
| On a Board, split into its plots | yes | no |
| Save from the window | SVG or PNG | The format it came in |

JulixPlot sends the data of the plot, and the window draws it. So it stays sharp at any size, and you can move in it.

## Looking changes nothing

Zoom, turn or hide a line, and only your view changes. The figure keeps the view that the script gave it. That is what you get when you save it, and what a Board shows. **Reset view** brings you back to it. To save another part of the plot, set the limits of its axes in the script.

The theme of the window changes nothing either. A figure has a white background in a dark window too, so what you see is what a report shows. For a dark figure, choose the [[guides/see-results/draw-a-figure#tips|theme]] in the script.

## How long a figure stays

Figures are files in the folder, in `.julix/figures`, and in a hub in `.paperboat/julix/figures`. They stay when Julia restarts and when you close Julix, until you [[guides/organise/delete-figures|delete them]]. Whoever gets a copy of the whole folder gets them too.

## See also

- **Topics:** [[guides/see-results/draw-a-figure|Draw a figure]], [[guides/see-results/look-at-a-figure|Look at a figure]], [[guides/organise/delete-figures|Delete or clear figures]]
- **Concepts:** [[concepts/boards|Boards]], [[concepts/cells-and-runs|Cells and runs]]
