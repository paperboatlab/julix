# Getting started with Julix

Julix is the Paperboat app for technical computing in Julia. You write a script, run it one part at a time, and see its values and figures beside the code.

On this page you write a short script that fits a model to a measured step response, run it, change it and save its figure. It takes about 15 minutes, a few of them for the first start of Julia.

> [!note] Picture: julix-getting-started-window
> **Shows:** the whole Julix window after a run, with every panel open.
> **State:** a folder `tank` that holds only `tank.jl`, the script of the section *Write a script* below, with `markersize = 5` added as in *Change it and run one cell*. Run with F5, then `5 + τ * log(10)` entered in the REPL. The run controls are open, the Workspace shows **Variables**, the Figure panel shows the figure with the title *Tank level after a step*.
> **Labels:** 1 the menus, 2 the folder's name in the bar, 3 Files, 4 the script, 5 the Figure panel, 6 the run controls, 7 the REPL, 8 the Workspace, 9 the buttons at the right end of the bar.
> **Crop:** the whole window.
> **Alt:** The Julix window with a folder, a script in three cells, a figure of a tank's level, the REPL and the Workspace.
> **Caption:** The script of this page after a run: a measured step response, the model fitted to it, and the values the script computed.

## The Julix window

The numbers are those in the picture.

1. **Menus.** Every command, with its key.
2. **Folder.** The folder or hub you work in. Click it to open another one.
3. **Files.** What is in the folder.
4. **Script.** Your code, split into cells.
5. **Figure.** The figure the script drew last.
6. **Run controls.** Run and stop, and what Julia is doing.
7. **REPL.** What a run prints, and a line where you type an expression.
8. **Workspace.** The variables of the session, the debugger, and the figures of every run.
9. **Buttons of the bar.** The runtimes, the notifications, the Board, and which panels show.

[[reference/interface|Interface]] describes every part of the window.

## Install Julix

Install Julix on the **Apps** page of the Paperboat Launcher, or in a terminal:

```sh
paperboat app install julix
```

Julia and the plotting package JulixPlot come with it. Julia runs in a container, so you need podman or docker, which [Install on Linux](pb:paperboat/guides/install/linux) and [Install on a Mac](pb:paperboat/guides/install/macos) explain. On a Mac, press {kbd}`Cmd` where this guide says {kbd}`Ctrl`.

## Open a folder

1. Open Julix from the Launcher, or with `paperboat app open julix`. The window shows the **Start** page.
2. Click **Open folder…** and choose or make a folder for your work, such as `tank`.

The folder's name stands in the bar, and **Files** lists what is in it.

## Write a script

1. Click **New script** at the top of **Files** ({kbd}`Ctrl N`), type `tank.jl` and click **Create**.
2. Replace the text of the new script by this one:

```julia
## Load the measurement
# The level of a tank in cm, after its valve opens at t = 5 s
t = collect(0:0.3:60)
h = @. 4.97 * (1 - exp(-max(t - 5, 0) / 14.2)) + 0.05 * sin(37t + cos(11t))

## Fit a first-order model
# The gain K and time constant τ with the smallest sum of squared errors
response(K, τ) = @. K * (1 - exp(-max(t - 5, 0) / τ))
cost(K, τ) = sum(abs2, h - response(K, τ))
K, τ = argmin(p -> cost(p...), Iterators.product(4:0.01:6, 10:0.1:20))
println("K = $K cm, τ = $τ s")

## Compare the model with the measurement
using JulixPlot
fig = Figure()
ax = Axis(fig[1, 1]; title = "Tank level after a step", xlabel = "t (s)", ylabel = "h (cm)")
scatter!(ax, t, h; label = "measured")
lines!(ax, t, response(K, τ); label = "fitted")
axislegend(ax; position = :rb)
fig
```

A line that starts with `##` opens a *cell*, a part of the script you can run alone. This script has three: the first makes the measurement, with a ripple in place of a sensor's noise; the second searches a grid for the best gain and time constant; the third draws both.

## Run it

Press {kbd}`F5`. Julix saves the script and runs it from top to bottom.

The first time, Julia gets ready, which takes a few minutes. Later starts take seconds. When the run is over you see its result in four places:

- The **Figure** panel shows the measured points and the fitted curve.
- The **REPL** shows what the script printed:

  ```text
  K = 4.97 cm, τ = 14.2 s
  ```

- Each line that made a value shows it at its right end, where there is room for it.
- The **Workspace** lists the variables. Click `h` to see its 201 values.

## Change it and run one cell

The points hide the curve. In the third cell, make them smaller:

```julia
scatter!(ax, t, h; label = "measured", markersize = 5)
```

Press {kbd}`Ctrl Enter`. Only this cell runs. It uses `t`, `h`, `K` and `τ` from the *session*, the running Julia that keeps your variables until you restart it, so nothing is fitted again.

## Ask a question in the REPL

A first-order tank reaches 90 % of its final level `τ * log(10)` seconds after its valve opens, and this one opens at 5 s. Click the line after `julia>` at the bottom of the REPL, type this and press {kbd}`Enter`:

```julia
5 + τ * log(10)
```

```text
37.69670832051545
```

The REPL works in the same session as the script. What you define there, a script can use, and the other way round.

## Save the figure

Click **Save the figure…** above the figure and give it a name, such as `tank.svg`. The script itself needs no saving: Julix writes it to the folder as you pause, and before each run.

## Next steps

| To | Read |
| --- | --- |
| Follow a longer example | [[tutorials/index\|Tutorials and examples]] |
| Learn how cells, runs and the session work together | [[concepts/cells-and-runs\|Cells and runs]] |
| Find a mistake in a script | [[guides/run/debug-a-script\|Debug a script]] |
| Draw other kinds of figures | [[guides/see-results/draw-a-figure\|Draw a figure]] |
| Work with measured signals | [[concepts/time-series\|Time series]] |
| See what changes when you come from MATLAB | [[concepts/from-matlab\|Julix for MATLAB users]] |

## Contents

### Introduction

```toctree
[[index]]
[[tutorials/index]]
[[concepts/index]]
```

### Topics

```toctree
[[guides/write/index]]
[[guides/run/index]]
[[guides/see-results/index]]
[[guides/organise/index]]
[[guides/share/index]]
[[with-other-apps]]
```

### Reference

```toctree
[[reference/functions/index]]
[[reference/interface]]
[[reference/shortcuts]]
[[reference/commands]]
[[reference/settings]]
[[reference/formats]]
[[reference/messages]]
[[troubleshooting]]
[[release-notes]]
```

### For developers

```toctree
[[technical/index]]
```
