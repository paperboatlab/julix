# Series

A time series: values with the times they belong to.

## Syntax

```julia
s = Series(t, value)
s = Series(value; dt, t0)
s = Series(table; t, value)
s = Series(…; name, unit, interpolation, events, start, labels, description)
```

## Description

`s = Series(t, value)` makes a series from a vector of times in seconds and the values at these times.

`s = Series(value; dt, t0)` is for values that come at even steps. You give the step `dt` instead of the times. The first value is at `t0`, or at 0 without it.

`s = Series(table; t, value)` takes the times and the values from the columns of a table, such as a `DataFrame` or a named tuple. `t` is the name of the column with the times, or `:t` without it. `value` names one column or several; without it, the series gets all columns except the times.

`s = Series(…; name, unit, …)` adds what the numbers alone don't say. Each of the three forms takes these keywords.

[[concepts/time-series|Time series]] explains what a series is good for.

## Examples

### Keep a measurement with its name and unit

Somebody read the level of a tank, at first often and then less often:

```julia
using JulixBase, JulixPlot
level = Series([0, 10, 20, 40, 60], [0.0, 2.52, 3.78, 4.67, 4.90]; name = "level", unit = "cm")
```

```text
Series(level: 5 samples, cm, linear, 0–60 s)
```

The name and the unit go with the series into plots, tables and files:

```julia
lines(level)
```

![The level of a tank as a line through five points, which rises fast and then levels off below five centimetres](../../../shots/julix-series-level-light.webp)

### Give the step instead of the times

A sensor that measures every half second needs no list of times:

```julia
u = Series([0.0, 1.2, 1.9, 2.4]; dt = 0.5, name = "u", unit = "V")
u.t
```

```text
4-element Vector{Float64}:
 0.0
 0.5
 1.0
 1.5
```

> [!example]- Make a series from a table
> A table often has several signals beside one column of times. Take one of them:
>
> ```julia
> record = (time = [0.0, 0.5, 1.0], x = [0.0, 0.12, 0.31], v = [0.0, 0.41, 0.35])
> Series(record; t = :time, value = :x, unit = "m")
> ```
>
> ```text
> Series(x: 3 samples, m, linear, 0–1 s)
> ```
>
> Without `value`, each sample has the values of all other columns, and the names of the columns become the labels:
>
> ```julia
> both = Series(record; t = :time)
> both.labels
> ```
>
> ```text
> 2-element Vector{String}:
>  "x"
>  "v"
> ```

> [!example]- Keep several channels in one series
> A value can be a vector, such as the three axes of an accelerometer. Give a matrix with one row for each time:
>
> ```julia
> acc = Series([0.0 0.1 9.81; 0.2 0.1 9.79; 0.4 0.0 9.80]; dt = 0.01,
>              name = "acc", unit = "m/s2", labels = ["x", "y", "z"])
> acc(0.005)
> ```
>
> ```text
> 3-element Vector{Float64}:
>  0.1
>  0.1
>  9.8
> ```

> [!example]- Take some of the samples, or change one
> In square brackets, a series behaves like a vector of samples and gives a series back:
>
> ```julia
> level[2:4]
> ```
>
> ```text
> Series(level: 3 samples, cm, linear, 10–40 s)
> ```
>
> The values themselves are the vector `level.value`. This writes a new value into the third sample:
>
> ```julia
> level.value[3] = 3.8
> level.value'
> ```
>
> ```text
> 1×5 adjoint(::Vector{Float64}) with eltype Float64:
>  0.0  2.52  3.8  4.67  4.9
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `t` | vector of numbers | The times in seconds. They never decrease. Two samples at one time make a jump. |
| `value` | vector, matrix or three-dimensional array | One value, one row or one matrix for each time. The elements are numbers, `true` and `false`, or text, and each may be `missing`. |
| `table` | any table of Julia's Tables interface | A `DataFrame`, a `CSV.File`, a named tuple of vectors and so on. |

With the package TimeSeries loaded, `Series(ta)` takes one of its `TimeArray`s.

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `name` | text | `""` | The name of the signal. |
| `unit` | text | none | The unit, such as `"cm"` or `"m/s"`. |
| `interpolation` | `:linear`, `:hold`, `:none` | `:linear` | How to read [[reference/functions/evaluate\|between two samples]]. |
| `events` | vector of [[reference/functions/events\|Event]] | none | Notes at certain times, such as "valve opens". |
| `start` | `Date` or `DateTime` | none | The date and the time of day at 0 seconds. |
| `labels` | vector of text | none | Names for the elements of a vector or a matrix. |
| `dt` | positive number | none | The step of even times. |
| `t0` | number | `0.0` | The time of the first value, beside `dt`. |
| `description` | text | none | A sentence about the signal. |

Between two samples, `:linear` follows a straight line, `:hold` keeps the earlier value, and `:none` has no value. A series from one column of a table takes the name of the column when you don't give one.

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | `Series` | The time series. |

`s.t`, `s.value`, `s.name`, `s.unit`, `s.interpolation`, `s.events`, `s.start`, `s.labels`, `s.dt` and `s.description` give you its parts. This is what else you can do with it:

| Write | You get |
| --- | --- |
| `s[3]`, `s[2:10]`, `s[end]` | These samples, as a series |
| `s(1.5)` | [[reference/functions/evaluate\|The value]] at 1.5 seconds |
| `length(s)` | The number of samples |
| `2s`, `a + b`, `abs.(s)` | A series with [[reference/functions/arithmetic\|other values]] |
| `DataFrame(s)` | A table with the times and the values |
| `save_results("run.pbr", s)` | [[reference/functions/save-results\|A results file]] |
| `TimeArray(s)` | A `TimeArray` of the package TimeSeries. The series needs a `start`. |

## Tips

- The unit and the other fields can't be set later. Make a new series: `Series(s.t, s.value; name = s.name, unit = "mm")`.
- `Series(t, value)` doesn't copy a vector of `Float64`. Write `Series(t, copy(value))` when you go on changing the vector.
- A click on the series in the **Workspace** [[guides/see-results/inspect-a-time-series|shows its graph and its samples]].

## See also

- **Functions:** [[reference/functions/evaluate|s(t)]], [[reference/functions/resample|resample]], [[reference/functions/lines|lines]], [[reference/functions/events|Events]]
- **Concepts:** [[concepts/time-series|Time series]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]]
