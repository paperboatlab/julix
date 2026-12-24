# Julix overview

Technical computing in Julia, with your scripts, values and figures in one window.

Julix runs plain `.jl` files. You split a script into cells, run them one at a time, and look at the values and figures they leave in the session. For work with measurements and control systems, the JulixBase package adds time series, results files, and stations and flows from [Simplicial](pb:simplicial/index). What you find goes on to the other apps: a fitted parameter to a flow, a figure to a note in [Malachite](pb:malachite/index), a results file to both.

> [!note] Picture: julix-overview-window
> **Shows:** the whole Julix window with a 3D surface in the Figure panel.
> **State:** the example 03 JulixPlot copied to a folder `plots`; `main.jl` run with F5; the Figure panel, made wide, shows the figure with the surface; the Workspace shows **Variables**, the REPL its output.
> **Crop:** the whole window.
> **Alt:** Julix with a script, a figure that holds a 3D surface, and the variables of the run.
> **Caption:** The example 03 JulixPlot after a run.

## Topics

| Topic | What you do there |
| --- | --- |
| [[getting-started\|Getting started with Julix]] | Write a first script, run it and save its figure |
| [[guides/write/index\|Write scripts]] | Make scripts, split them into cells, and edit them with completion and search |
| [[guides/run/index\|Run scripts]] | Run a script, a cell or a line; stop it; step through it; use packages, stations and flows |
| [[guides/see-results/index\|See results]] | Look at variables, time series and figures, and compare runs on a Board |
| [[guides/organise/index\|Organise your work]] | Open folders, hubs and examples, manage files, arrange the window |
| [[guides/share/index\|Share results]] | Save figures and results, make a package, work together in a shared hub |
| [[with-other-apps\|Work with other apps]] | Use what Simplicial, Articula and Malachite make, and give them your results |
| [[reference/functions/index\|Functions]] | Every function for time series, stations and results files, with examples |

## Featured examples

| | ![The way of a ship that turns around, as points, with one line that has a hook in it and one that follows the points](shots/julix-find-a-wrong-value-result-light.webp) | ![A map of 180 pairs of gains, and the position of a cart before and after](shots/julix-balance-a-cart-pole-result-light.webp) |
| --- | --- | --- |
| **[[tutorials/compare-on-a-board\|Fit a step response and compare two tries]]** | **[[tutorials/find-a-wrong-value\|Find a wrong value]]** | **[[tutorials/balance-a-cart-pole\|Balance a cart-pole from a script]]** |
| Fit a model to a measurement, and keep two tries side by side on a Board. | Stop a script where a value goes wrong, and watch how it gets there. | Try 180 pairs of gains on a model, and write the best pair into its flow. |

[[tutorials/index|Tutorials and examples]] has them all.

## Related information

- [[concepts/index|Concepts]]: cells, the session, figures, Boards and time series explained
- [[concepts/from-matlab|Julix for MATLAB users]]: what you know, and what it is called here
- [Paperboat overview](pb:paperboat/index): the other apps, and how they fit together
