# vcat

Join series that follow each other in time.

## Syntax

```julia
s = vcat(a, b)
s = vcat(parts...)
```

## Description

`s = vcat(a, b)` puts the samples of `b` after those of `a`, and keeps the events of both. The two are parts of one signal, so they have the same name and the same unit, and `b` doesn't start before `a` ends.

`s = vcat(parts...)` joins all series in the vector `parts`.

## Examples

### Join the files of a logger

A logger starts a new file every ten seconds. Read each into a [[concepts/time-series|series]], and join them:

```julia
using JulixBase
first_file = Series([0, 5, 10], [0.0, 3.1, 4.2]; name = "level", unit = "cm")
second_file = Series([15, 20], [4.6, 4.8]; name = "level", unit = "cm")
level = vcat(first_file, second_file)
```

```text
Series(level: 5 samples, cm, linear, 0–20 s)
```

> [!example]- Join recordings that all start at 0
> When each file counts its times from 0, move the times of the second one first:
>
> ```julia
> again = Series([0, 5, 10], [4.8, 4.9, 4.9]; name = "level", unit = "cm")
> later = Series(again.t .+ 20, again.value; name = again.name, unit = again.unit)
> vcat(level, later).t'
> ```
>
> ```text
> 1×8 adjoint(::Vector{Float64}) with eltype Float64:
>  0.0  5.0  10.0  15.0  20.0  20.0  25.0  30.0
> ```
>
> The two samples at 20 seconds are a jump. Read at this time, the series gives the later one.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `a`, `b`, … | [[reference/functions/series\|Series]] | The parts, the earliest first. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | One series with all samples. It has the interpolation of the first part. |

## Tips

- *cannot concatenate Series with different names* means that the parts aren't the same signal. Two signals side by side belong in a table: [[reference/functions/synchronize|synchronize]] puts them on the same times.

## See also

- **Functions:** [[reference/functions/window|window]], [[reference/functions/series|Series]], [[reference/functions/synchronize|synchronize]]
