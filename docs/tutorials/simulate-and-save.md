# Simulate a station and keep the results

In this tutorial you run a station from a script, design a check of its model, and save the run.

## What you need

- A station package (`.pst`) made in Simplicial, with at least one input, in a folder of yours.
- [JulixBase](../guides/run/install-julixbase.md).

## 1. Load the station

Make a script `run.jl` in the same folder. Change the file name to yours.

```julia
## Station
using JulixBase, JulixPlot
st = Station("model.pst")
```

Press {kbd}`Ctrl Enter`. The REPL lists the states, inputs, outputs and parameters.

## 2. Give it a step

```julia
## Step
r = simulate(st; u = 1.0, duration = 5, dt = 0.001)
lines(r)
```

Run the cell. The **Figure** panel shows one axis per output.

## 3. Look at its linear model

```julia
## Linear model
A, B, C, D = linearize(st)
```

Run the cell. `A`, `B`, `C` and `D` show in the **Workspace** as tables of values.

## 4. Save the run

```julia
## Save
save_results("run.pbr", r; title = "Step response")
```

Run the cell. `run.pbr` appears in **Files**, with the outputs, the settings, the parameters and the station's module by its hash.

## What you have

A run you can compare with Simplicial's: with a number for the input, the results have the same bits.

> [!note] Screenshot placeholder: julix-simulate-and-save-result
> **Shows:** the script, the outputs plotted and the matrices in Variables.
> **State:** all cells run with a station that has at least one input.
> **Label:** 1 the script, 2 the output plot, 3 `A` open as a table, 4 `run.pbr` in Files.
> **Crop:** whole window 1440x900. Light and dark.

## See also

- [Stations in Julia](../concepts/stations-in-julia.md)
- [linearize](../reference/functions/linearize.md)
