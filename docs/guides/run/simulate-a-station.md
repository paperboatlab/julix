# Simulate a station

Use this to run a station that Simplicial packaged, from a Julia script, with inputs you choose.

## Before you start

[Install JulixBase](install-julixbase.md) and have a `.pst` file in the folder.

## Steps

1. Make a script beside the station file.
2. Write `using JulixBase, JulixPlot`.
3. Load the station: `st = Station("model.pst")`, and run the cell. Note `st.inputs` and `st.outputs`.
4. Run it: `r = simulate(st; u = 1.0, duration = 5)`.
5. Plot the outputs: `lines(r)`.

## What you see when it worked

The **Figure** panel shows one axis per output. In the **Workspace**, `r` is a run with its outputs, shown as a graph.

> [!note] Screenshot placeholder: julix-simulate-a-station-result
> **Shows:** a script that loads and simulates a station, with the plot of its outputs.
> **State:** a folder with a station `.pst` and the script of the steps above, run.
> **Label:** 1 `Station(...)`, 2 the figure with one axis per output, 3 `r` in Variables.
> **Crop:** whole window 1440x900. Light and dark.

## Variations

- **A signal input:** `u = (t = [0, 1, 2], u = [0, 1, 1])`.
- **A function:** `u = t -> sin(t)`. The result is not guaranteed to match Simplicial's.
- **Other parameters:** `Station("model.pst"; p = (k = 2.0,))`.
- **A controller design:** `A, B, C, D = linearize(st)`.
- **Keep the run:** `save_results("run.pbr", r)`.

## If it doesn't work

- **It runs an FMU:** JulixBase does not run FMUs. Export the model again as the message says.
- **Several object types:** pass `type = "..."` to `Station`.

## See also

- [Station](../../reference/functions/station.md)
- [simulate](../../reference/functions/simulate.md)
- [Run a flow on a station](run-a-flow.md)
