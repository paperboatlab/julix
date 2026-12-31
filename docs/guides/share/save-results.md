# Save results

A results file, `.pbr`, keeps signals together with their times, names and units, and with what made them. Another script reads it back as it was, and a flow in Simplicial can play its signals. For bare numbers, a [[guides/share/write-files|CSV file]] is enough.

## Save series and read them back

The functions are in the package JulixBase, which comes with Julix. This script saves two [[concepts/time-series|time series]] in one file:

```julia
using JulixBase

t = 0:0.1:10
level = Series(t, 4.97 .* (1 .- exp.(-t ./ 1.42)); name = "level", unit = "cm")
flow = Series(t, 0.8 .* (t .> 1); name = "flow", unit = "l/min", interpolation = :hold)
save_results("tank.pbr", [level, flow]; title = "Tank level after a step")
```

`tank.pbr` appears in **Files**. Any other script in the folder loads it, and takes a series out by its name:

```julia
r = load_results("tank.pbr")
r["level"]
```

```text
Series(level: 101 samples, cm, linear, 0–10 s)
```

`keys(r)` lists the names in the file. When you save to the same name again, the file is replaced.

To see the signals without a script, click `tank.pbr` in **Files**: [[guides/see-results/look-at-a-results-file|Look at a results file]].

## Save a table with its parameters

Plain vectors work too. Give them names, with the times as `t`, and tell the units. What you computed them with goes into the file as parameters:

```julia
K, τ = 4.97, 1.42
fit = K .* (1 .- exp.(-t ./ τ))
save_results("fit.pbr", (t = t, level = fit);
    units = Dict("level" => "cm"),
    parameters = [(name = "K", value = K, unit = "cm"), (name = "tau", value = τ, unit = "s")])
```

A table of the package DataFrames can stand in the place of `(t = t, level = fit)`.

What looks like a password, a key or a token, in a parameter or in any other text of the file, is written as `[removed]`: [[reference/functions/save-results#what-is-left-out|What is left out]].

## Save a simulation

The result of [[reference/functions/simulate|simulate]] saves in one line, `save_results("run.pbr", r)`. The file then has every output, the parameters of the model, the run settings that you gave, and the messages of the run. [[tutorials/simulate-and-save|Simulate a station and keep the results]] shows it from the start.

## Save a Board

No code is needed for the cards of a [[guides/see-results/build-a-board|Board]]. **Save board as…** in the Board's **⋮** menu writes the numbers behind all its cards to a results file, and **Export…** in a card's menu those of one card. In the browser of a [[guides/share/share-a-hub|shared hub]] you give the file a name, and it goes into the hub.

## Use the file elsewhere

| Where | What it does with the file |
| --- | --- |
| Julix | [[reference/functions/load-results\|load_results]] reads any results file. A click on it in **Files** does the same, and [[guides/see-results/look-at-a-results-file\|lists its signals]] in the Workspace. One that was saved from a Board opens as a Board again: click it, and press **Open in Board**. |
| [Simplicial](pb:simplicial/index) | The block **From series** plays a signal of the file in a flow. |
| [Malachite](pb:malachite/index) | The line `![[tank.pbr]]` in a note draws the signals as a plot, in which you can zoom and measure: [Show a results file](pb:malachite/guides/see-results/show-a-results-file). |
| Python | `paperboat.results` reads and writes it: [Results in Python and C++](pb:paperboat/develop/results). |
| A terminal | `paperboat pbr inspect tank.pbr` tells what is in it: [Work with results files](pb:paperboat/guides/terminal/check-results). |
| Any other program | The file is a zip. Inside, each table is a CSV file. |

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *tank.pbr is a results file* | You clicked the file in **Files**, and Julia isn't running. Press **Load as a variable**. For a Board, press **Open in Board**. |
| *every Series in a multi-series vector must have a non-empty name* | The file keeps the series by name. Give each one a `name`. |

## See also

- **Topics:** [[guides/see-results/look-at-a-results-file|Look at a results file]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]], [[tutorials/simulate-and-save|Simulate a station and keep the results]]
- **Functions:** [[reference/functions/save-results|save_results]], [[reference/functions/load-results|load_results]], [[reference/functions/results-writer|ResultsWriter]]
- **Reference:** [[reference/formats|File formats]]
