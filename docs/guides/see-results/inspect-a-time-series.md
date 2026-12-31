# Look at and edit a time series

A [[concepts/time-series|time series]] holds values together with their times, a name and a unit. The Workspace shows one as a graph, and lets you correct a sample by hand. This is a quick way to see a measurement for the first time.

## See it as a graph

Time series are in the package JulixBase, which comes with Julix. Run this script. It holds the level of a tank, read every half second, and one reading is wrong:

```julia
using JulixBase

level = [0.0, 0.6, 1.1, 1.5, 1.9, 19.0, 2.4, 2.6, 2.8, 2.9, 3.0]
raw = Series(0:0.5:5, level; name = "level", unit = "cm")
```

```text
Series(level: 11 samples, cm, linear, 0–5 s)
```

Click the row `raw` in the **Variables** tab. The **Graph** tab draws the series over its times, and the wrong reading stands out as a spike at 2.5 s.

![A time series in the Workspace with its name, its unit, and a graph with one spike.](../../shots/julix-inspect-a-time-series-graph-light.webp)

*A series open in **Variables**. The graph shows the wrong reading (4). The name, the unit (1) and the way to read between the samples (2) can be changed here.*

Drag in the graph to move it, and scroll to zoom. A double click brings the whole series back. Below the graph are **Move**, **Zoom**, **Fit**, **Measure** and **More**, the same tools as [[guides/see-results/look-at-a-figure#hide-lines-and-pick-a-tool|below a plot in the Figure panel]]. When a later run gives `raw` new values, the graph that is open shows them. A series with several channels has a line for each, and a legend names them in the corner where it hides the least. Where a sample is `NaN` or `missing`, the line has a gap.

## Correct a sample

1. In the row of tabs above the graph (3), open **Samples**. It lists the times and values, 100 at a time.
2. In row 6, change 19.0 to `2.2` and press {kbd}`Enter`.
3. Go back to **Graph**. The spike is gone.

The series in the session has changed, not the file it came from and not the script. To keep the correction, [[guides/share/save-results|save the series]], or write it into the script.

## Change how it is read

**Name** and **Unit** are the words at the axes. **Between samples** says what the series is worth between two readings:

| Choice | Between two samples | Good for |
| --- | --- | --- |
| **Linear** | A straight line | Measurements of something that changes smoothly |
| **Hold** | The earlier value, until the next sample | The output of a controller, a switch |
| **Samples only** | Nothing | Single events, laboratory samples |

The graph follows, and so do the functions that read the series at other times, such as [[reference/functions/resample|resample]].

The **Time** tab tells you where the series starts and ends, how many samples it has, the step between them when it is even, and its events.

## Look at a run

The result of [[reference/functions/simulate|simulate]] opens in the same way, with a line for each output. When a flow has run, the series it recorded are listed under it, and you open them one by one. They are for reading only.

## Look at a results file

A click on a results file, `.pbr`, in **Files** loads it as a variable, and the **Workspace** lists its signals. Each opens to a plot of its own, which shows the file and can't be edited. [[guides/see-results/look-at-a-results-file|Look at a results file]] goes through it, up to a picture for a report.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Enter a number or missing* | The text isn't a number. For a sample without a value, type `missing`. |
| A time is refused | Times never go backwards: a time lies between the one before it and the one after it. |
| You can't add or remove rows | The Workspace changes samples that are there. To cut or join series, use [[reference/functions/window\|window]] and [[reference/functions/vcat\|vcat]]. |

## See also

- **Functions:** [[reference/functions/series|Series]], [[reference/functions/lines|lines, lines!]], [[reference/functions/window|window]]
- **Topics:** [[guides/see-results/look-at-a-results-file|Look at a results file]]
- **Concepts:** [[concepts/time-series|Time series]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]]
