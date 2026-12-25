# Time series

A time series is a signal with its clock: values, the times they belong to, and a rule for what lies between them. Measurements, the runs of a [[concepts/stations-in-julia|station]] and [[guides/share/save-results|results files]] all come as time series, so you read, draw, combine and save them in the same way. The package JulixBase, which [[guides/run/use-a-package#packages-that-come-with-julix|comes with Julix]], has them as the type `Series`.

## What a series holds

```julia
using JulixBase
level = Series([0, 1, 3], [2.0, 4.0, 5.0]; name = "level", unit = "cm")
```

```text
Series(level: 3 samples, cm, linear, 0–3 s)
```

Times are in seconds and values are numbers. The steps don't have to be even: here one is a second long and the next one two. Beside its values, a series knows its name, its unit, how to read between two samples, and *events*, which are notes at a time, such as "valve opens". A value can also be a vector or a matrix, for a signal with several channels, such as the three axes of an accelerometer.

A plain Julia vector has none of this. That is why the **Workspace** shows a vector as a table, and a series as a graph over its time.

## Between two samples

A sensor gives a value now and then. What was the level after two seconds, when nobody measured? Call the series with a time, and it answers by its rule, the *interpolation*:

![The same three samples three times: joined by straight lines, as steps, and alone](../shots/julix-time-series-between-light.webp)

*The same three samples with the three rules. At two seconds, the first gives 4.5, the second 4, and the third no value.*

| Interpolation | At 2 s | Use it for |
| --- | --- | --- |
| `:linear`, the default | `4.5` | What changes smoothly: a temperature, a position |
| `:hold` | `4.0` | What jumps and stays: a switch, a setpoint, a digital output |
| `:none` | `missing` | What has no value between two samples: counts, events |

These are the rules that Simplicial has for the signals it records and plays, so a series means the same in both.

Two samples at one time make a jump. The first is the value just before it, and the second counts from then on:

```julia
push = Series([0, 1, 1, 2], [0.0, 0.0, 5.0, 5.0])
push(0.999), push(1)
```

```text
(0.0, 5.0)
```

Before its first sample and after its last one, a series keeps the end value, unless you say otherwise: `level(5)` is 5.

## Series together

You can add two series when their times and units are the same. Otherwise the sum would have no clear meaning, and JulixBase says so:

```julia
pump = Series([0, 0.5, 2], [2.0, 2.0, 4.0]; name = "pump", unit = "cm")
level + pump
```

```text
ArgumentError: Series times do not match; call synchronize first
```

[[reference/functions/synchronize|synchronize]] puts both on common times, and reads each one between its samples by its own rule:

```julia
a, b = synchronize(level, pump)
a + b
```

```text
Series(5 samples, cm, linear, 0–3 s)
```

Units go along: the sum of two levels is in cm, and a voltage times a current, `u .* i`, has the unit `V·A`. JulixBase writes units down and compares them; it doesn't convert cm to m.

## See also

- **Topics:** [[guides/see-results/inspect-a-time-series|Look at and edit a time series]], [[guides/share/save-results|Save results]]
- **Functions:** [[reference/functions/series|Series]], [[reference/functions/evaluate|s(t)]], [[reference/functions/synchronize|synchronize]], [[reference/functions/resample|resample]], [[reference/functions/events|Events]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]]
