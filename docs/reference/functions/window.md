# window

Cut out the part of a series between two times.

## Syntax

```julia
w = window(s, t1, t2)
w = window(s, t1, t2; exact = true)
w = window(s, t1, t2; exact = true, before, after)
```

## Description

`w = window(s, t1, t2)` gives the samples of `s` from `t1` to `t2`, both included, with the events in this time.

`w = window(s, t1, t2; exact = true)` makes the series begin at `t1` and end at `t2`. Where there is no sample at these times, it reads one as [[reference/functions/evaluate|s(t)]] does.

`before` and `after` say what to read when `t1` or `t2` lies outside the series.

## Examples

### Average over the time after a start

A motor speeds up, and you want its mean speed once it runs evenly, after the sixth second:

```julia
using JulixBase, Statistics
t = 0:0.5:10
speed = Series(t, 97 .* (1 .- exp.(-t ./ 1.2)); name = "speed", unit = "rad/s")
steady = window(speed, 6, 10)
```

```text
Series(speed: 9 samples, rad/s, linear, 6–10 s)
```

```julia
round(mean(steady.value); digits = 1)
```

```text
96.8
```

The times stay as they are. For a series that begins at 0, write `Series(steady.t .- 6, steady.value)`.

### Get both ends exactly

Between 1.2 and 2.2 seconds there are samples at 1.5 and 2 only. With `exact`, the series has one at each end too:

```julia
window(speed, 1.2, 2.2).t, window(speed, 1.2, 2.2; exact = true).t
```

```text
([1.5, 2.0], [1.2, 1.5, 2.0, 2.2])
```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series. |
| `t1`, `t2` | numbers | The first and the last time in seconds. `t1` isn't later than `t2`. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `exact` | `true`, `false` | `false` | Add samples at `t1` and `t2`. |
| `before`, `after` | `:hold`, `:zero`, `:extrapolate`, `:repeat` | `:hold` | What to read outside the series. |

With `exact`, a sample is added only where there is none. [[reference/functions/evaluate|s(t)]] shows the four rules for `before` and `after`.

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `w` | [[reference/functions/series\|Series]] | The part between the two times, with the name and the unit of `s`. |

## See also

- **Functions:** [[reference/functions/findtime|findtime]], [[reference/functions/resample|resample]], [[reference/functions/vcat|vcat]]
