# synchronize

Put several series on the same times, so that you can calculate with them.

## Syntax

```julia
a2, b2 = synchronize(a, b)
a2, b2 = synchronize(a, b; on)
a2, b2 = synchronize(a, b; on = :uniform, dt)
a2, b2, c2 = synchronize(a, b, c; …, before, after)
```

## Description

`a2, b2 = synchronize(a, b)` gives both [[concepts/time-series|series]] at all times that one of them has. Each one is read between its samples in its own way.

`a2, b2 = synchronize(a, b; on)` chooses other times: those that both have, or those of the first series.

`a2, b2 = synchronize(a, b; on = :uniform, dt)` puts them on even steps of `dt` seconds, over the time that both cover.

You can give more than two series, and say with `before` and `after` what to read where a series has not begun or is over.

## Examples

### Multiply two signals that were sampled apart

A voltage is set once a second, and a current is measured in between. Their product, the power, needs both at the same times:

```julia
using JulixBase
u = Series([0, 1, 2, 3], [0.0, 12.0, 12.0, 6.0]; name = "u", unit = "V", interpolation = :hold)
i = Series([0, 0.5, 1.5, 2.5], [0.0, 0.0, 1.8, 2.3]; name = "i", unit = "A")
u2, i2 = synchronize(u, i)
p = u2 .* i2
```

```text
Series(7 samples, V·A, linear, 0–3 s)
```

```julia
[p.t p.value]
```

```text
7×2 Matrix{Float64}:
 0.0   0.0
 0.5   0.0
 1.0  10.8
 1.5  21.6
 2.0  24.6
 2.5  27.6
 3.0  13.8
```

The voltage keeps its value between two of its samples, because it was made with `:hold`, and the current follows straight lines.

### Choose the common times

These are the times that you get with each value of `on`:

```julia
for on in (:union, :intersect, :first)
    println(rpad(on, 10), synchronize(u, i; on)[1].t)
end
println(rpad(:uniform, 10), synchronize(u, i; on = :uniform, dt = 0.5)[1].t)
```

```text
union     [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]
intersect [0.0]
first     [0.0, 1.0, 2.0, 3.0]
uniform   [0.0, 0.5, 1.0, 1.5, 2.0, 2.5]
```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `a`, `b`, … | [[reference/functions/series\|Series]] | The series, two or more. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `on` | `:union`, `:intersect`, `:uniform`, `:first` | `:union` | Which times to take. |
| `dt` | positive number | | The step for `:uniform`, in seconds. |
| `before`, `after` | `:hold`, `:zero`, `:extrapolate`, `:repeat` | `:hold` | What to read outside a series. |

| `on` | The common times |
| --- | --- |
| `:union` | All times of all series |
| `:intersect` | The times that every series has |
| `:uniform` | Even steps of `dt`, from the latest start to the earliest end |
| `:first` | The times of the first series |

[[reference/functions/evaluate|s(t)]] shows the four rules for `before` and `after`.

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `a2`, `b2`, … | [[reference/functions/series\|Series]] | The series at the common times, in the order in which you gave them. |

## Tips

- After the last sample of a series, its value is held. When one recording is much longer than the other, choose `:uniform`, which ends with the shorter one.

## See also

- **Functions:** [[reference/functions/resample|resample]], [[reference/functions/arithmetic|Arithmetic on series]]
- **Concepts:** [[concepts/time-series#series-together|Series together]]
