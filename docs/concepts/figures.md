# Figures

A figure is anything your code shows as a picture. Julix keeps each one under the run that drew it.

## What it is

Every display your code makes becomes a figure, from `display(x)`, a run's last value or a plotting package:

- a **JulixPlot figure**, drawn live in the window, with 2D axes to pan and zoom and 3D axes to orbit;
- a **picture**, anything shown as SVG or PNG: Plots.jl, CairoMakie or your own type.

Figures are numbered within their run. The **Figure** panel shows one, by default the newest of the last run; the **Figures** tab lists all.

## Why it works this way

Twenty plots would mean twenty windows. Keeping figures by run lets you compare with the run before and delete a run's figures together. JulixPlot sends a description, not a picture, so the window draws it sharp at any size.

## What it means in practice

- **Pan, zoom and orbit change only the view.**
- **Figures are kept on disk** in `.julix/figures/` (in a hub, `.paperboat/julix/figures/`) and come back when the folder opens.
- **Saving keeps the script's view**, not yours: see [Save a figure](../guides/share/save-a-figure.md).
- **Keep one beside others** on a [Board](boards.md).

## See also

- [Look at a figure](../guides/see-results/look-at-a-figure.md)
- [Delete figures](../guides/organise/delete-figures.md)
