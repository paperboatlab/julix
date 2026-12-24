# resample

Read a series at other times, for example at even steps.

## Syntax

```julia
r = resample(s; dt)
r = resample(s, ts)
r = resample(s, ts; interpolation, before, after)
```

## Description

`r = resample(s; dt)` puts the [[concepts/time-series|series]] `s` on even steps of `dt` seconds. The new times start at the first sample of `s` and end at the last one, or before it when the step doesn't fit.

`r = resample(s, ts)` gives a series with the values of `s` at the times `ts`.

`r = resample(s, ts; interpolation, before, after)` also says how to read between the samples of `s`, and what to read outside them. The form with `dt` takes these keywords too.

## Examples

### Put uneven samples on even steps

A logger wrote a temperature whenever it found the time. For a filter you need one value a second:

```julia
using JulixBase, JulixPlot
temp = Series([0, 1.3, 2.1, 4.8, 6], [20.0, 24.5, 26.0, 29.4, 30.1];
    name = "temperature", unit = "°C")
even = resample(temp; dt = 1)
```

```text
Series(temperature: 7 samples, °C, linear, 0–6 s)
```

The new values lie on the straight lines between the old ones:

```julia
fig, ax = scatterlines(even.t, even.value; label = "every second")
scatter!(ax, temp.t, temp.value; label = "logged", marker = :diamond, markersize = 14)
ax.xlabel = "t (s)"; ax.ylabel = "temperature (°C)"
axislegend(ax; position = :rb)
fig
```

![Five logged temperatures as diamonds at uneven times, and seven even samples on the line between them](../../../shots/julix-resample-even-light.webp)

> [!example]- Hold each value until the next one
> The output of a digital controller stays at its value until the next step. Read it with `:hold`, and no value appears that the controller never gave:
>
> ```julia
> u = Series([0, 1, 3], [0.0, 2.0, 1.0]; name = "u", unit = "V")
> resample(u; dt = 0.5, interpolation = :hold).value'
> ```
>
> ```text
> 1×7 adjoint(::Vector{Float64}) with eltype Float64:
>  0.0  0.0  2.0  2.0  2.0  2.0  1.0
> ```

> [!example]- Read one series at the times of another
> To compare a measurement with a simulation, read the simulation at the times of the measurement:
>
> ```julia
> sim = Series(0:0.01:6, [20 + 10.6 * (1 - exp(-t / 2)) for t in 0:0.01:6]; unit = "°C")
> deviation = temp - resample(sim, temp.t)
> round.(deviation.value; digits = 2)'
> ```
>
> ```text
> 1×5 adjoint(::Vector{Float64}) with eltype Float64:
>  0.0  -0.57  -0.89  -0.24  0.03
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series to read. |
| `ts` | range or vector of numbers | The new times in seconds. They never decrease. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `dt` | positive number | | The step in seconds. |
| `interpolation` | `:linear`, `:hold`, `:none` | that of `s` | How to read between two samples. |
| `before`, `after` | `:hold`, `:zero`, `:extrapolate`, `:repeat` | `:hold` | What to read outside the samples. |

You give either `ts` or `dt`. The new series keeps the interpolation that you give. [[reference/functions/evaluate|s(t)]] shows the four rules for `before` and `after`.

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `r` | [[reference/functions/series\|Series]] | The series at the new times, with the name, the unit and the events of `s`. |

## Tips

- `resample` reads values and doesn't average. When you go to a step that is much longer, a fast swing in `s` can turn into a slow one that never was there. Smooth the series first.
- For several series, [[reference/functions/synchronize|synchronize]] finds the common times.

## See also

- **Functions:** [[reference/functions/synchronize|synchronize]], [[reference/functions/window|window]], [[reference/functions/timeinfo|timeinfo, isuniform]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]]
