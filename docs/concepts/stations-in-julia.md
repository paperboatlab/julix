# Stations in Julia

A station package from Simplicial (`.pst`) is a model you can run from a Julia script.

## What it is

The package carries the model as a WebAssembly module. JulixBase runs that module in the same runtime with the same settings as Simplicial. You see it as a system `dx/dt = f(t, x, u)`, `y = g(t, x, u)`, or run whole flows on it.

## Why it works this way

The module computes every number; Julia only moves them in and out. So a run with engine blocks or tables for its inputs gives the same bits as Simplicial on every platform. You can design a controller in Julia and trust that the station behaves as you simulated it.

## What it means in practice

- **Guaranteed:** flows, and `simulate` with numbers or tables as inputs.
- **Not guaranteed:** a Julia function as input, and `ODEProblem`, because Julia or SciML computes part of the run.
- **No FMUs:** a station that runs an FMU has no module.

## See also

- [Simulate a station](../guides/run/simulate-a-station.md)
- [Station](../reference/functions/station.md)
