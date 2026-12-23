# Look at a figure

Use this to find a figure your code drew, and move around in it.

## Steps

1. Run code that draws one. The **Figure** panel opens on the last figure of the run.
2. In a JulixPlot figure with 2D axes, drag to pan, scroll to zoom, {kbd}`Ctrl` drag to zoom to a box, click to pin a reading, or double-click to go back.
3. In a figure with 3D axes, drag to orbit and scroll to zoom.
4. Press **Reset view** to go back to the view the script drew.

## What you see when it worked

The head names the figure and its script, such as **Figure 2** and `main.jl`. The view follows your mouse.

> [!note] Picture: julix-look-at-a-figure-julixplot
> **Shows:** the Figure panel with a figure that has a flat plot and a 3D surface.
> **State:** the script of this page in the folder `tank`, run; the surface turned a little with the mouse.
> **Labels:** 1 the figure's number and its script, 2 Reset view, 3 Save the figure…, 4 Clear figure.
> **Crop:** the Figure panel.
> **Alt:** The Figure panel with a line plot above a 3D surface.
> **Caption:** The Figure panel. 2 brings the first view back, 3 saves the figure, 4 empties the panel.

> [!note] Picture: julix-look-at-a-figure-list
> **Shows:** the Figures tab with the figures of several runs.
> **State:** `tank.jl` from the page *Getting started with Julix*, run three times (F5, then its last cell with Ctrl Enter, then a second script `pump.jl` that draws two figures); the tab **Figures**, the pointer on a row of the older run so that its × shows.
> **Labels:** 1 a run with its time, 2 a figure of it, 3 the × that deletes it.
> **Crop:** the Workspace panel.
> **Alt:** The Figures tab with a list of runs and the figures each one drew.
> **Caption:** The figures of every run, newest first. A click shows a figure again.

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
