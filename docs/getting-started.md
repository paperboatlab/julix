# Getting started

In this tutorial you install Julix, copy one of its examples into a folder of yours, run it, and change one cell. It takes about fifteen minutes, most of it Julia starting the first time.

You need Paperboat, on Linux (x86_64) or a Mac with Apple silicon, and podman or docker, because Julia runs in a container. See [Install on Linux](pb:paperboat/guides/install/linux) and [Install on a Mac](pb:paperboat/guides/install/macos). On a Mac, make podman's machine once with `paperboat runtime machine init`; Julix is tested with podman's machine and with Colima, not with Docker Desktop. Without podman or docker, Julix uses a Julia installed on your computer. On a Mac, press {kbd}`Cmd` where this page says {kbd}`Ctrl`.

## The window

> [!note] Screenshot placeholder: julix-getting-started-window
> **Shows:** the whole Julix window after a run.
> **State:** the 02 Notebook example copied to `~/work`, `main.jl` run with F5, the run controls open.
> **Label:** 1 menus, 2 folder name, 3 Files, 4 script with cells, 5 Figure, 6 run controls, 7 REPL, 8 Workspace, 9 runtimes, notifications, Board and panels keys.
> **Crop:** whole window 1440x900. Light and dark.

**Files** lists the folder, the script is in the middle with the **Figure** beside it, the **REPL** is below and the **Workspace**, with variables, debugger and figures, is at the right. [Interface](reference/interface.md) describes every part.

## 1. Install Julix

On the Launcher's **Apps** page, install Julix, or in a terminal:

```sh
paperboat app install julix
```

This installs the Julia runtime and JulixPlot too.

## 2. Open Julix

Open it from the Launcher, or with `paperboat app open julix`. With no folder, the window shows the **Start** page.

## 3. Open the example

Press {kbd}`Ctrl K`, type `example`, and choose **Open example: 02 Notebook**. The example opens read-only, in a new window.

## 4. Copy it into your folder

Press **Copy to a folder…** on the line at the top and choose a folder of yours, such as `~/work`. The copy, `02-notebook`, opens in its own window.

## 5. Run the script

Click `main.jl` in **Files** and press {kbd}`F5`. The first time, Julia gets ready, which takes a few minutes; later starts take seconds.

The **REPL** shows what the script prints, the **Workspace** lists its variables (`K̂` and `τ̂`, the fitted gain and time constant, among them), and each line that assigned a value shows it at its end. The **Figure** panel shows the last figure drawn.

## 6. Run one cell

Click in the cell that starts with `## The fit, as a figure` and press {kbd}`Ctrl Enter`. Only that cell runs, and its last value shows as a figure.

## 7. Change it and run it again

In the next cell, `## display() makes a figure too`, change `20.0` to `40.0` and press {kbd}`Ctrl Enter`. The last figure, titled τ = 40.0 s, shows. Every run's figures stay in the **Figures** tab.

## What you made

A copy of the example that is yours, a session with its variables, and figures from several runs. Next:

- [Cells and runs](concepts/cells-and-runs.md)
- [Look at a figure](guides/see-results/look-at-a-figure.md)
- [Debug a script](guides/run/debug-a-script.md)

## All the documentation

```toctree
[[index|Home: what Julix is, and every part of these docs]]
[[tutorials/index|Tutorials: longer worked examples]]
[[guides/index|Guides: one page for each task]]
[[concepts/index|Concepts: how Julix thinks]]
[[reference/index|Reference: the window, keys, settings, commands, formats, messages and functions]]
[[with-other-apps|With other apps]]
[[troubleshooting|Troubleshooting]]
[[release-notes|Release notes]]
[[technical/index|Technical: for contributors]]
```

## See also

- [Home](index.md)
