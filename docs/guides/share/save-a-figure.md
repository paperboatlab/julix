# Save a figure

The button **Save the figure…** in the **Figure** panel writes the figure you see as an SVG or a PNG file, for a report, a slide or a note. When a script should write the file again at each run, let it call `save`.

## Save the figure you see

1. Show the figure: click it under **Figures** in the **Workspace**, or click **→ figure 1** in the REPL.
2. Press **Save the figure…** at the top of the **Figure** panel.
3. Choose a folder and a name. The dialog suggests the name of the script with the number of the figure, such as `tank-figure-1.svg`.

End the name in `.svg` for a drawing that stays sharp at every size, or in `.png` for a picture of pixels, which every program takes. The file has the whole figure as the script drew it, also while you are zoomed in on a part of it.

A figure that another plotting package drew as an image saves in the format it came in.

## Save it from the script

The ending of the name sets the format:

```julia
using JulixPlot

t = 0:0.5:60
h = 4.97 .* (1 .- exp.(-t ./ 14.2))
fig, ax = lines(t, h; axis = (title = "Tank level", xlabel = "t (s)", ylabel = "h (cm)"))
save("tank-level.svg", fig)
```

```text
"tank-level.svg"
```

| Ending | What you get |
| --- | --- |
| `.svg` | A drawing, for web pages, notes and slides |
| `.pdf`, `.eps` | A drawing, for LaTeX and for journals |
| `.png` | A picture with two pixels for each unit of the figure's size |
| `.html` | A web page with the drawing in it |

The file goes beside the script. A folder in the name, as in `figures/tank-level.svg`, is made if it isn't there.

## Set the size

A figure is 600 units wide and 450 high until you give it a `size`. In a PDF that is 450 points across, which fills the text of an A4 page. Give a figure the width it has in your document, and its letters have the right size too:

```julia
fig = Figure(size = (600, 300))
ax = Axis(fig[1, 1]; xlabel = "t (s)", ylabel = "h (cm)")
lines!(ax, t, h)
save("tank-level.png", fig; px_per_unit = 3)
```

With three pixels for each unit, this picture has 1800 × 900 of them.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Not saved as SVG* | The session keeps its newest 20 JulixPlot figures, 512 MB together, to draw them as SVG. An older one, or one from before a restart, saves only as PNG. Run the script again to get the SVG. See [the message](../../reference/messages.md#julix.msg.figure-svg-not-kept). |
| *Not saved as JPG* | The panel writes SVG and PNG. For PDF, EPS or a web page, use `save` in the script. See [the message](../../reference/messages.md#julix.msg.figure-format-refused). |
| The dialog opens in your documents folder | The figure is from an example, and an example's folder can't be written to. |
| The dialog is called *Download the figure* | You are in a [[guides/share/share-a-hub\|shared hub]]. Choose **SVG** or **PNG**, and your browser downloads the file. |

## See also

- **Topics:** [[guides/see-results/draw-a-figure|Draw a figure]], [[guides/see-results/look-at-a-figure|Look at a figure]], [[guides/share/save-results|Save results]] for the numbers behind it
- **Reference:** [[reference/interface#figure|The Figure panel]]
