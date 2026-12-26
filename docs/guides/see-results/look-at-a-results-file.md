# Look at a results file

A results file, `.pbr`, holds the signals of a run with their times, names and units. Click one in **Files** to see what is in it without writing a line: the **Workspace** lists its signals with a small curve each, and every signal opens to a plot that you can save as a picture for a report.

## Save a run

A results file can come from your own script or from another app. This script makes a small one, with the level of a tank and the flow into it. Save it as `save.jl` in your folder and press {kbd}`F5`:

```julia
using JulixBase

t = 0:0.1:10
level = Series(t, 4.97 .* (1 .- exp.(-t ./ 1.42)); name = "level", unit = "cm")
flow = Series(t, 0.8 .* (t .> 1); name = "flow", unit = "l/min", interpolation = :hold)
save_results("tank.pbr", [level, flow]; title = "Tank level after a step")
```

`tank.pbr` appears in **Files**. [[guides/share/save-results|Save results]] says what else can go into such a file.

## Load it

Click `tank.pbr` in **Files**. Julix loads it into the [[concepts/folder-and-session|session]] as a variable with the name of the file, and the REPL shows the call:

```julia
using JulixBase: load_results
tank = load_results("tank.pbr")
```

```text
Results("tank.pbr": 1 tables, 2 signals)
```

Loading runs code. In a folder where Julia isn't running, Julix says *tank.pbr is a results file* and waits for you: press **Load as a variable**.

The name is spelt as Julia allows, so `motor-test.pbr` becomes `motor_test`. When the name is in use, Julix adds a number: `run.pbr` becomes `run_2`, because Julia has a function `run`. A second click on the same file loads it into the same variable again.

## Read the signals

The **Variables** tab has the row `tank`, and below it a row for each signal: its name, how many samples it has, its unit and a small curve.

> [!note] Picture: julix-look-at-a-results-file-signals
> **Shows:** the Workspace after `tank.pbr` was loaded: the variable `tank` with its two signals `level` and `flow` and their small curves.
> **State:** a folder `tank` with `save.jl` of this page, run once with F5, so Julia runs; `tank.pbr` clicked in **Files**; **Variables** tab; no signal open.
> **Labels:** 1 the row of the variable `tank`, 2 the row of the signal `level`, 3 the small curve of `flow`, 4 the field **Filter variables**.
> **Crop:** the Workspace, from its head to a little below the last signal.
> **Alt:** The Workspace with a variable and, below it, two signals with their sizes, units and curves.
> **Caption:** The variable of the file (1) and its signals: each row has the name, the number of samples and the unit (2), and a curve (3). **Filter variables** (4) finds a signal by its name.

**Filter variables** finds a signal by its name, or by what the file calls it. At most 50 signals of a file are listed. A line below them says how many there are, and you filter for one of the others.

A script that loads a results file of the folder, as in `r = load_results("tank.pbr")`, gets the same rows below its variable.

## Open a signal as a plot

Click the row `level`. The plot opens below it, with its keys above it.

> [!note] Picture: julix-look-at-a-results-file-plot
> **Shows:** the signal `level` open as a plot, with the buttons above it and the legend below.
> **State:** as for `julix-look-at-a-results-file-signals`, then a click on the row `level`; the view as it opens, no cursors.
> **Labels:** 1 the choice time, x–y, fft, 2 cursors, 3 zoom, pan and the button that shows all the data, 4 signals, 5 the ⋮ menu.
> **Crop:** the Workspace, the open signal with its plot and legend.
> **Alt:** The level of the tank plotted over ten seconds, with the buttons of the plot above it.
> **Caption:** A signal open as a plot: what is drawn against what (1), the cursors (2), zoom and pan (3), the signals shown (4) and the menu with the exports (5).

| Button and key | What it does |
| --- | --- |
| **time**, **x–y**, **fft** | Draws the signals over time, the first against the others, or the spectrum of each |
| **cursors** {kbd}`C` | Two lines, A and B, that you drag, with the differences between them. Over time only |
| **zoom** {kbd}`Z` | A drag draws a box to zoom into. Without it, a drag with {kbd}`Ctrl` does the same |
| **pan** | A drag moves the plot, and the wheel zooms |
| The button with the frame {kbd}`A` | Shows all the data again, as a double click does |
| **signals** | Adds other signals of the file to the plot, or takes them away |
| **⋮** | The grid ({kbd}`G`), an axis or a lane for each unit, and the exports |

The keys work after you have clicked in the plot. Press **signals** and tick `flow`, and the plot shows both, with an axis in cm at the left and one in l/min at the right.

## Put the plot into a report

Set up the plot as you want to show it, then open its **⋮** menu and choose under **Export**:

| Choice | You get |
| --- | --- |
| **Picture, SVG** or **Picture, PNG** | The plot as a picture. SVG stays sharp at every size |
| **Copy picture** {kbd}`Ctrl Shift C` | The picture on the clipboard, to paste into the report |
| **CSV, visible range** or **CSV, all** | The numbers of the signals shown, with their units in the head of each column |
| **Results (.pbr), visible range…** or **Results (.pbr), all…** | A results file of the signals shown |
| **MAT…** | The signals shown, as a file for MATLAB |

The files are downloads, named after the title of the results file, here `tank-level-after-a-step.svg`. To put the plot into a note in [Malachite](pb:malachite/index) instead, write `![[tank.pbr]]` there: [Show a results file](pb:malachite/guides/see-results/show-a-results-file).

## When the file changes

The rows show the file as it is now. While a script in Julix writes the file anew, for example with a [[reference/functions/results-writer|ResultsWriter]], the numbers of samples and the curves grow. The variable itself keeps what it was loaded with, so click the file again to give your script the new samples.

In a [[guides/share/share-a-hub|shared hub]], a guest who may run code loads results files and opens their signals too.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *tank.pbr is a results file*, and nothing is loaded | Julia isn't running. Press **Load as a variable**. |
| The message offers **Open in Board** | The file was saved from a [[concepts/boards\|Board]]. **Open in Board** makes the Board again, and **Load as a variable** lists its signals. |
| *no file tank.pbr* below the variable | The file was deleted, moved or renamed. Put it back and click it again. |
| A signal has no curve, and opens to *Text: read it in the session* | It holds text, such as the *on* and *off* of a pump, which isn't plotted. Read it in the REPL, for example with `tank["pump"]`. |

## See also

- **Topics:** [[guides/share/save-results|Save results]], [[guides/see-results/inspect-a-time-series|Look at and edit a time series]], [[guides/see-results/build-a-board|Build a Board of results]]
- **Functions:** [[reference/functions/load-results|load_results]], [[reference/functions/results|Results]], [[reference/functions/save-results|save_results]]
- **Reference:** [[reference/interface#workspace|Workspace]], [[reference/formats#results-files|File formats: Results files]]
