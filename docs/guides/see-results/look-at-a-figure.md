# Look at a figure

Use this to find a figure your code drew, and move around in it.

## Steps

1. Run code that draws one. The **Figure** panel opens on the last figure of the run.
2. In a JulixPlot figure with 2D axes, drag to pan, scroll to zoom, {kbd}`Ctrl` drag to zoom to a box, click to pin a reading, or double-click to go back.
3. In a figure with 3D axes, drag to orbit and scroll to zoom.
4. Press **Reset view** to go back to the view the script drew.

## What you see when it worked

The head names the figure and its script, such as **Figure 2** and `main.jl`. The view follows your mouse.

> [!note] Screenshot placeholder: julix-look-at-a-figure-julixplot
> **Shows:** the Figure panel with a JulixPlot figure with 2D and 3D axes.
> **State:** the 03 JulixPlot example run.
> **Label:** 1 the head with figure and script, 2 Reset view, 3 Save the figure…, 4 Clear figure.
> **Crop:** the Figure panel. Light and dark.

## Variations

- **A figure from an earlier run:** the **Workspace**'s **Figures** tab lists runs that drew figures, newest first. Click a figure. {kbd}`Ctrl K` lists them too.
- **From a line or the REPL:** **→ figure** shows the figure that line drew.
- **Delete a run's figures:** the **×** on the run's line in the **Figures** tab.
- **More room:** drag the edge between the script and the **Figure** panel.
- **A picture** (SVG or PNG from Plots.jl, CairoMakie or your own type) shows as it came, without panning.

## If it doesn't work

- **No Figure panel:** it appears once there is a figure. {kbd}`Ctrl Alt F` shows it.

## See also

- [Save a figure](../share/save-a-figure.md)
- [Delete figures](../organise/delete-figures.md)
- [Figures](../../concepts/figures.md)
