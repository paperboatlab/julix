# Look at and edit a time series

Use this to see a `Series` or a run over its times, and to correct its samples.

## Before you start

The session holds a series. Make one with [JulixBase](../run/install-julixbase.md):

```julia
using JulixBase
s = Series(0:0.1:10, sin.(0:0.1:10); name = "u", unit = "V")
```

## Steps

1. In the **Workspace**'s **Variables** tab, click the series' row.
2. Read the **Graph** tab.
3. Open the **Samples** tab. Change a value, or type `missing`.
4. Set **Name**, **Unit** and **Between samples** (**Linear**, **Hold** or **Samples only**).
5. Open the **Time** tab for the start, the span, the number of samples, the step and the events.

## What you see when it worked

The graph follows the change, and the variable in the session holds the new value.

> [!note] Picture: julix-inspect-a-time-series-graph
> **Shows:** a series open in the Variables tab, on its graph.
> **State:** the script of this page in the folder `tank`, run; the row `raw` open.
> **Labels:** 1 Name and Unit, 2 Between samples, 3 the tabs Graph, Samples and Time, 4 the graph.
> **Crop:** the Workspace panel.
> **Alt:** A time series in the Workspace with its name, its unit and its graph.
> **Caption:** A series open in **Variables**. You can change its name, its unit and its samples here.

## Variations

- **Long series:** **Samples** shows 100 rows at a time, with **Previous** and **Next**. **Open…** opens the rows shown as a table.
- **Many channels:** the graph and table show 16 channels and say how many there are.
- **A station's run** (`SystemRun`) shows as a graph. What a flow run recorded is listed under it, read-only.

## If it doesn't work

- **A value is refused:** type a number or `missing`.
- **You cannot add or remove rows** here: do it in code.

## See also

- [Time series](../../concepts/time-series.md)
- [Series](../../reference/functions/series.md)
