# lines, lines!

Plot a series or a run with JulixPlot.

## Syntax

```julia
using JulixBase, JulixPlot

fig = lines(s)
lines!(ax, s)
fig = lines(run)
fig = lines(run; names)
lines!(ax, run, name)
```

## Description

For a series: a line, steps for `:hold`, points for `:none`, one for each element of a vector or matrix value, with a short mark for each event. The axis labels come from the name and unit.

For a [SystemRun](system-run.md) or [FlowRun](flow-run.md): one axis for each output or series, stacked. A run fed a Julia function says in its title that it is not guaranteed.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `s` | `Series` | | The series. |
| `ax` | JulixPlot `Axis` | | The axis to draw into. |
| `run` | `SystemRun` or `FlowRun` | | A station's run. |
| `names` | vector of names | every output or numeric series | What to draw. |
| `figure`, `axis` | named tuples | empty | Options for `lines(s)`'s figure and axis. |

## Outputs

`lines` returns a JulixPlot figure. `lines!` returns what it drew.

## Example

```julia
using JulixBase, JulixPlot

t = 0:0.1:10
s = Series(t, exp.(-t / 3); name = "x", unit = "m")
lines(s)
```

## See also

- [Look at a figure](../../guides/see-results/look-at-a-figure.md)
