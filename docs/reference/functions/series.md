# Series

A time series: times in seconds and a value at each time.

## Syntax

```julia
s = Series(t, value)
s = Series(value; dt, t0 = 0.0)
s = Series(table; t = :t, value = :x)
s = Series(t, value; name, unit, interpolation, events, start, labels, dt, description)
```

## Description

`t` is a vector of times in seconds. They never decrease and are never `NaN`. Two samples may have the same time: the pair is a step. `value` has time as its first dimension: a vector for one number per time, an `N×m` matrix for a vector per time, an `N×r×c` array for a matrix per time. Its elements are `Float64`, `Int64`, `Bool` or `String`, or these with `missing`.

The second form makes even times from `t0` with step `dt`. The third takes any Tables.jl table, such as a named tuple or a DataFrame.

Index a series with `s[i]` or `s[2:10]` to get a series. `length(s)` is the number of samples and `s.t`, `s.value`, `s.name` and `s.unit` are its fields. A series is also a Tables.jl table with a column `t`.

With the TimeSeries package loaded, `TimeArray(s)` and `Series(ta)` convert both ways. `TimeArray(s)` needs `start`.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text | `""` | The signal's name. |
| `unit` | text or `nothing` | `nothing` | Its unit, such as `"V"`. |
| `interpolation` | `:linear`, `:hold`, `:none` | `:linear` | How a value between samples is read. `:none`: samples only. |
| `events` | vector of `Event` | none | Events on the series. |
| `start` | `Date`, `DateTime` or `nothing` | `nothing` | The calendar date of time 0. |
| `labels` | vector of text | `nothing` | One name for each element of a vector or matrix value. |
| `dt` | positive number or `nothing` | `nothing` | The step, when the times are even. |
| `description` | text or `nothing` | `nothing` | A note on the series. |

## Outputs

A `Series`.

## Example

```julia
using JulixBase

t = 0:0.1:5
u = Series(t, sin.(t); name = "u", unit = "V")
v = Series([1.0, 2.0, 4.0]; dt = 0.5, t0 = 1.0, name = "v")
```

In the **Workspace** a series shows as a graph: see [Look at a time series](../../guides/see-results/inspect-a-time-series.md).

## See also

- [Time series](../../concepts/time-series.md)
- [s(t)](evaluate.md)
- [lines](lines.md)
