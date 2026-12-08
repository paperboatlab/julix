Figures
=======

What the code shows as SVG or PNG becomes a figure, kept per run.

Saving a figure
---------------

From 0.3.0, the Figure panel's **Save** key (at the right of its header, beside the hide key) saves the figure shown.
The save dialog opens in the folder you opened, with the figure's name, for example ``plot-figure-2.svg``.
For an example, it opens in your Documents folder, since an example is never written. Choose SVG or PNG by
the file's extension. A name with no extension gets the first format offered.

- A figure your code showed as SVG or PNG (Plots.jl, CairoMakie…) saves as it came: an SVG as SVG, a PNG as PNG.
- A JulixPlot figure saves as SVG or PNG, drawn by JulixPlot as the script drew it (the same as
  ``save("figure.svg", fig)``), not with your pan or zoom. The running session keeps the 20 newest figures for this, up to 512 MB together; a larger one saves as PNG.
  An older one, or one from before a restart, saves as PNG only, as the panel draws it, and the
  notification says why. Run the script again to save it as SVG.

Julix writes the file, not your code, so an example's figures save too.

.. note:: Not written yet: the figures pane and runs. JulixPlot.jl (interactive figures on the kit's plots)
   gets its own section when it lands.
