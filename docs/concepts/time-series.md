# Time series

A time series is a set of times and a value at each, with what lies between them.

## What it is

JulixBase's `Series` holds times in seconds, one value per time (a number, a vector or a matrix), a name, a unit, an interpolation and events. A station's run and a results file give series too.

- **`:linear`** reads a straight line between samples.
- **`:hold`** keeps the earlier sample until the next: a signal that steps.
- **`:none`** has values at the samples only.

Two samples at one time are a step: the first is the value just before, the second at and after.

## Why it works this way

One type for measured signals, results files and runs means the same code reads, plots, combines and saves them. The rules for reading between samples match those of Simplicial's stations.

## What it means in practice

- **Combine series on the same times.** Use [synchronize](../reference/functions/synchronize.md) first.
- **Units travel** with sums and products.
- **Julix shows a series as a graph**, and its samples as a table you can edit. A plain vector shows as a table, not a graph, because it has no times.

## See also

- [Series](../reference/functions/series.md)
- [Look at and edit a time series](../guides/see-results/inspect-a-time-series.md)
