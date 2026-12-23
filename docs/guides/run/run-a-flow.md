# Run a flow on a station

Use this to run a flow file with its blocks, such as steps and controllers, around a station.

## Before you start

[Install JulixBase](install-julixbase.md), and have a `.pst` and a `.psf` in the folder.

## Steps

1. Make a script beside the files and write `using JulixBase, JulixPlot`.
2. Load the station: `st = Station("model.pst")`.
3. Run the flow: `r = simulate(st, "control.psf")`.
4. List what it gave: `keys(r)`.
5. Plot it: `lines(r)`.

## What you see when it worked

`keys(r)` lists the monitors' inputs and the recorded series. The **Workspace** shows `r` with its series under it.

## Variations

- **Change the run:** `simulate(st, "control.psf"; duration = 3, solver = :rk4)`.
- **Set a gain first:** `set_variable!("control.psf", "K", K)`, then run.
- **Give a From series block a session series:** `simulate(st, psf; data = Dict("from-1" => u))`.

## If it doesn't work

- **The station has no objects or several types:** `simulate(JulixBase.load_station("model.pst"), "control.psf")`.

## See also

- [simulate with a flow file](../../reference/functions/simulate-flow.md)
- [FlowRun](../../reference/functions/flow-run.md)
