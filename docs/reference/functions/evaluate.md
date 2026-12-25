# s(t)

Read the value of a series at any time.

## Syntax

```julia
y = s(t)
y = s.(ts)
y = s(t; before, after)
```

## Description

`y = s(t)` gives the value of the [[concepts/time-series|series]] `s` at the time `t`. When `t` lies between two samples, the interpolation of the series decides: `:linear` reads the straight line between them, `:hold` gives the earlier sample, and `:none` gives `missing`.

`y = s.(ts)`, with a dot, reads the series at each time in `ts` and gives a vector.

`y = s(t; before, after)` also says what to read before the first sample and after the last one. Without it, the series keeps its end values.

## Examples

### Read a value between two samples

The level of a tank was measured at 0, 10, 20, 40 and 60 seconds. This reads it at half a minute:

```julia
using JulixBase
level = Series([0, 10, 20, 40, 60], [0.0, 2.52, 3.78, 4.67, 4.90]; name = "level", unit = "cm")
level(30)
```

```text
4.225
```

At many times, write a dot after the name:

```julia
level.(0:15:60)
```

```text
5-element Vector{Float64}:
 0.0
 3.15
 4.225
 4.7275
 4.9
```

### Read a series outside its samples

A pump runs with a pattern that was recorded for four seconds. What does it do before and after? Each of the four rules gives another answer:

```julia
using JulixPlot
pump = Series([0, 1, 2, 4], [1.0, 3.0, 2.0, 2.5]; name = "pump", unit = "V")
t = -2:0.01:7
fig = Figure(size = (700, 420))
for (i, rule) in enumerate((:hold, :zero, :extrapolate, :repeat))
    row, col = (i + 1) ÷ 2, 2 - i % 2
    ax = Axis(fig[row, col]; title = ":$rule", limits = (-2, 7, -4, 5))
    lines!(ax, t, [pump(x; before = rule, after = rule) for x in t]; color = :gray)
    lines!(ax, pump.t, pump.value; linewidth = 3)
end
fig
```

![The same four seconds of a signal in four plots, each with another way to go on: at the end values, at zero, along the last straight line, and as a repeated pattern](../../../shots/julix-evaluate-outside-light.webp)

The thick line is the recording in volts over seconds, and the grey one is what `pump(t)` gives. `before` and `after` can be different.

> [!example]- Read a jump
> Two samples at the same time are a jump. Here a valve opens after one second:
>
> ```julia
> valve = Series([0, 1, 1, 2], [0.0, 0.0, 1.0, 1.0])
> valve(0.999), valve(1)
> ```
>
> ```text
> (0.0, 1.0)
> ```
>
> At the jump itself, the later value counts.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series to read. |
| `t` | number | The time in seconds. |
| `ts` | range or vector of numbers | Several times, for `s.(ts)`. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `before` | `:hold`, `:zero`, `:extrapolate`, `:repeat` | `:hold` | What to read before the first sample. |
| `after` | the same | `:hold` | What to read after the last sample. |

`:hold` keeps the end value and `:zero` gives 0. `:extrapolate` goes on along the last straight line; a series with `:hold` keeps its end value instead. `:repeat` starts the series again from its other end. For a series with the interpolation `:none`, only `:zero` and `:repeat` give a value outside the samples.

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `y` | the kind of the samples | A number, a vector, a matrix, a text, or `missing`. |

## Tips

- To get a series and not only values, use [[reference/functions/resample|resample]].
- A series of text can't be read along a straight line. Make it with `interpolation = :hold`.
- A station reads a series in the same way, so `s(t)` shows you what a flow gets from it.

## See also

- **Functions:** [[reference/functions/series|Series]], [[reference/functions/resample|resample]], [[reference/functions/findtime|findtime]]
- **Concepts:** [[concepts/time-series#between-two-samples|Between two samples]]
