# events, addevent, deleteevent

Events mark times on a series, such as a step or a fault.

## Syntax

```julia
e = Event(t, name; kind, value, note)
list = events(s)
addevent!(s, t, name; kind, value, note)
s2 = addevent(s, e)
deleteevent!(s, name)
s2 = deleteevent(s, e)
```

## Description

The forms with `!` change the series; the others return a new one and leave `s` as it was. Events stay in time order. Deleting by name removes every event of that name.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `s` | `Series` | | The series. |
| `t` | number, not `NaN` | | The time in seconds. |
| `name` | text | | The event's name. |
| `kind`, `value`, `note` | text or `nothing` | `nothing` | Free fields, kept in a results file. |

## Outputs

`events` returns a vector of `Event`. The others return a `Series`.

## Example

```julia
using JulixBase
s = Series([0.0, 1.0, 2.0], [0, 0, 1])
addevent!(s, 2.0, "step"; note = "input on")
events(s)
```

## See also

- [Series](series.md)
