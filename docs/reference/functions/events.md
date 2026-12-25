# events, addevent, deleteevent

Note on a series what happened at a certain time.

## Syntax

```julia
addevent!(s, t, name)
addevent!(s, t, name; kind, value, note)
addevent!(s, e)
s2 = addevent(s, …)

list = events(s)

deleteevent!(s, name)
deleteevent!(s, e)
s2 = deleteevent(s, …)

e = Event(t, name; kind, value, note)
```

## Description

`addevent!(s, t, name)` adds an event with a name at the time `t` to the [[concepts/time-series|series]] `s`. An event is a note such as "valve closed": it changes no value.

`addevent!(s, t, name; kind, value, note)` keeps up to three more texts with it.

`addevent!(s, e)` adds an event that you made with `Event`.

`list = events(s)` gives all events of the series, in the order of their times.

`deleteevent!(s, name)` takes all events with this name off the series. `deleteevent!(s, e)` takes off this one.

With `!`, the functions change `s`. `addevent` and `deleteevent` without it leave `s` as it is and give you a new series.

## Examples

### Mark what happened in an experiment

The level of a tank rose for 20 seconds, until somebody closed the valve. Then a leak showed:

```julia
using JulixBase, JulixPlot
t = 0:1:60
h = [x <= 20 ? 5.0 * (1 - exp(-x / 14)) : 3.8 - 0.02 * (x - 20) for x in t]
level = Series(t, h; name = "level", unit = "cm")
addevent!(level, 20, "valve closed"; note = "by hand")
addevent!(level, 32, "leak found")
events(level)
```

```text
2-element Vector{Event}:
 Event(20.0, "valve closed"; note = "by hand")
 Event(32.0, "leak found")
```

A plot of the series marks each event with a short line at the bottom, and `axislegend` makes a legend that says which is which:

```julia
fig = Figure()
ax = Axis(fig[1, 1])
lines!(ax, level)
axislegend(ax)
fig
```

![The level of a tank, which rises and then falls slowly, with two short marks on the time axis at 20 and 32 seconds, named in a legend](../../../shots/julix-events-marks-light.webp)

### Go to an event

An event knows its time, so you can cut the series there:

```julia
closed = events(level)[1]
window(level, closed.t, closed.t + 10)
```

```text
Series(level: 11 samples, cm, linear, 20–30 s)
```

The part from 20 to 30 seconds keeps the first event and not the second.

> [!example]- Take an event off again
> ```julia
> deleteevent!(level, "leak found")
> length(events(level))
> ```
>
> ```text
> 1
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series. |
| `t` | number | The time of the event in seconds. |
| `name` | text | What happened. |
| `e` | `Event` | An event, from `Event` or from `events`. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `kind` | text | none | The kind of event, for example `"fault"`. |
| `value` | text or number | none | A value that belongs to it. It is kept as a text. |
| `note` | text | none | A remark. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `list` | vector of `Event` | The events. Each has the fields `t`, `name`, `kind`, `value` and `note`. |
| `s2` | [[reference/functions/series\|Series]] | A new series with the change. |

## Tips

- [[reference/functions/save-results|save_results]] keeps the events in the file.
- [[reference/functions/window|window]], [[reference/functions/resample|resample]] and calculations keep the events of the series that they are given.

## See also

- **Functions:** [[reference/functions/series|Series]], [[reference/functions/window|window]], [[reference/functions/lines|lines]]
- **Topics:** [[guides/see-results/inspect-a-time-series|Look at and edit a time series]]
