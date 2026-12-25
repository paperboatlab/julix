# findtime

Find the sample that belongs to a time.

## Syntax

```julia
i = findtime(s, t)
i = findtime(s, t; nearest = true)
i = findtime(s, t; atol)
i = findtime(s, t; side)
```

## Description

`i = findtime(s, t)` gives the number of the sample at the time `t`, or `nothing` when there is no sample at exactly this time.

`i = findtime(s, t; nearest = true)` gives the sample that is closest to `t`.

`i = findtime(s, t; atol)` gives the closest sample too, but only when it is at most `atol` seconds away.

`i = findtime(s, t; side)` says which sample you want at a jump, where two have the same time: `:left` the one before, `:right` the one after.

## Examples

### Start at a certain time

You want the samples of a run from five seconds on. A logger rarely writes at exactly the time you think of, so ask for the nearest one:

```julia
using JulixBase
speed = Series([0.0, 2.49, 5.02, 7.51, 10.0], [0.0, 61.0, 84.0, 93.0, 97.0];
    name = "speed", unit = "rad/s")
i = findtime(speed, 5; nearest = true)
```

```text
3
```

```julia
speed[i:end]
```

```text
Series(speed: 3 samples, rad/s, linear, 5.02–10 s)
```

### Accept a sample only when it is close

With `atol`, you get `nothing` when the closest sample is too far away:

```julia
findtime(speed, 5; atol = 0.1), findtime(speed, 6; atol = 0.1)
```

```text
(3, nothing)
```

> [!example]- Choose a side of a jump
> A valve opens at one second, so the series has two samples there:
>
> ```julia
> valve = Series([0, 1, 1, 2], [0, 0, 1, 1])
> findtime(valve, 1; side = :left), findtime(valve, 1; side = :right)
> ```
>
> ```text
> (2, 3)
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series. |
| `t` | number | The time in seconds. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `nearest` | `true`, `false` | `false` | Take the closest sample. Of two that are equally close, you get the earlier one. |
| `atol` | number, 0 or more | `0.0` | How far away the sample may be, in seconds. |
| `side` | `:left`, `:right` | `:right` | Which of several samples at one time. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `i` | whole number or `nothing` | The number of the sample, from 1. |

## Tips

- `s.t[i]` and `s.value[i]` are its time and its value.
- To read a value and not a place, use [[reference/functions/evaluate|s(t)]].

## See also

- **Functions:** [[reference/functions/window|window]], [[reference/functions/evaluate|s(t)]], [[reference/functions/eachsample|eachsample]]
