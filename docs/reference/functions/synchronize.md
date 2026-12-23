# synchronize

Several series on one time base.

## Syntax

```julia
a2, b2 = synchronize(a, b)
a2, b2 = synchronize(a, b; on = :union, dt, before = :hold, after = :hold)
```

## Description

Resamples every series onto the same times, each with its own interpolation. Do this before you add or multiply series with different times.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `a, b, …` | `Series` | | The series. |
| `on` | `:union`, `:intersect`, `:uniform`, `:first` | `:union` | All times; the times they share; an even grid over the overlap; the first series' times. |
| `dt` | positive number | | The step, needed with `:uniform` and refused otherwise. |
| `before`, `after` | as in [s(t)](evaluate.md) | `:hold` | The values outside a series. |

## Outputs

A tuple of series, in the order given.

## Example

```julia
using JulixBase
a = Series([0.0, 1.0, 2.0], [0.0, 1.0, 2.0])
b = Series([0.0, 2.0], [10.0, 20.0])
a2, b2 = synchronize(a, b)
a2 + b2
```

## See also

- [Arithmetic on series](arithmetic.md)
- [resample](resample.md)
