# timeinfo, isuniform

See when a series starts and ends, how many samples it has, and whether its steps are even.

## Syntax

```julia
info = timeinfo(s)
tf = isuniform(s)
```

## Description

`info = timeinfo(s)` gives the facts about the times of the [[concepts/time-series|series]] `s` in one named tuple.

`tf = isuniform(s)` is `true` when all steps from one sample to the next are the same. A filter and a spectrum need such a series.

## Examples

### Look at a recording before you use it

A logger should have written a value every tenth of a second. Did it?

```julia
using JulixBase
speed = Series([0.0, 0.1, 0.2, 0.4, 0.5], [0, 4, 7, 11, 12]; name = "speed", unit = "rad/s")
info = timeinfo(speed)
```

```text
(start = 0.0, stop = 0.5, length = 5, dt = nothing, isuniform = false, start_date = nothing)
```

```julia
isuniform(speed)
```

```text
false
```

One sample is missing at 0.3 seconds, so the steps aren't even. `info.length` and the other names give you one fact alone. [[reference/functions/resample|resample]] puts the series on even steps:

```julia
isuniform(resample(speed; dt = 0.1))
```

```text
true
```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series. |

## Output arguments

`info` has these fields:

| Field | Type | Description |
| --- | --- | --- |
| `start` | number | The time of the first sample in seconds; `nothing` when there is none. |
| `stop` | number | The time of the last sample. |
| `length` | whole number | The number of samples. |
| `dt` | number or `nothing` | The step that the series was made with. |
| `isuniform` | `true`, `false` | Whether the steps are even. |
| `start_date` | `DateTime` or `nothing` | The date and the time of day at 0 seconds. |

`tf` is `true` or `false`.

## Tips

- `dt` is what somebody wrote down, and `isuniform` looks at the times themselves. A series made from a vector of times has no `dt`, even when its steps are the same.
- Steps count as even when they differ by less than 10⁻¹² of their length, which is the rounding of the times.

## See also

- **Functions:** [[reference/functions/resample|resample]], [[reference/functions/series|Series]]
- **Topics:** [[guides/see-results/inspect-a-time-series|Look at and edit a time series]]
