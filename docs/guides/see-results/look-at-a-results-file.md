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

![The Workspace with a variable and, below it, two signals with their sizes, units and curves.](../../shots/julix-look-at-a-results-file-signals-light.webp)

*The variable of the file (1) and its signals: each row has the name, the number of samples and the unit (2), and a curve (3). **Filter variables** (4) finds a signal by its name.*

**Filter variables** finds a signal by its name, or by what the file calls it. At most 50 signals of a file are listed. A line below them says how many there are, and you filter for one of the others.

A script that loads a results file of the folder, as in `r = load_results("tank.pbr")`, gets the same rows below its variable.

## Open a signal as a plot

Click the row `level`. The plot opens below it, with a button for its signal above and a bar of tools below.

![The level of the tank plotted over ten seconds, with a button for the signal above the plot and a bar of tools below it.](../../shots/julix-look-at-a-results-file-plot-light.webp)

*A signal open as a plot: the signal shown (1), **Add signal** (2), **Move** and **Zoom** (3), **Fit** (4), **Measure** (5) and **More** (6).*

A button above the plot bears the name and the colour of its signal. A click hides the line, and a second click shows it again. **Add signal** lists the signals of the file: tick one to draw it in the same plot. Tick `flow`, and the plot shows both, with an axis in cm at the left and one in l/min at the right.

Each tool in the bar is a picture. Point at one, and its name and its key show.

| Below the plot | What it does |
| --- | --- |
| **Move** | A drag moves the plot, and the wheel zooms |
| **Zoom** {kbd}`Z` | A drag draws a box to zoom into. A drag with {kbd}`Ctrl` does the same without it |
| **Fit** {kbd}`A` | Shows all the data again, as a double click does |
| **Measure** {kbd}`C` | Two lines, A and B, that you drag, with the differences between them |
| **More** | The **View**: **Time**, **X–Y**, which draws the other signals against the first, or **Frequency**, the spectrum of each. Then the grid ({kbd}`G`), an axis or a lane for each unit, and the exports |

The keys work after you have clicked in the plot.

A signal whose samples are vectors or matrices has one button, and a line for each element. The values at A and B name the elements by their places, such as `R[1,1]` for the first row and column of a matrix `R`.

## Put the plot into a report

Set up the plot as you want to show it, then open **More** and choose under **Export**:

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
