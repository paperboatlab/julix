# FlowRun, recorded

What a flow run returns.

## Syntax

```julia
r = simulate(st, psf)
r["node.port"]
r["name"]
r.name
all = recorded(r)
```

## Description

Each monitor input is a series. What a To series block recorded is a series by its own name, with its unit and labels. A monitor with one input can be read by the monitor's name alone.

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `r["node.port"]` | text | A monitor input, such as `"scope-x.a"`. |
| `r["name"]`, `r.name` | text | A recorded series. |

## Outputs

`keys(r)` lists the series. `recorded(r)` returns an ordered dictionary of the recorded series by name. Other fields:

| Field | Meaning |
| --- | --- |
| `records` | Every sample, in the order the run sent them. |
| `flow`, `flow_text` | The flow's path or text. |
| `station`, `system`, `objects`, `variables` | What ran. |
| `guaranteed`, `messages`, `settings`, `started`, `finished` | As in a [SystemRun](system-run.md). |

## Example

`model.pst` and `control.psf` stand for your own station package and flow, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase
st = Station("model.pst")
r = simulate(st, "control.psf")
for (name, s) in recorded(r)
    println(name, ": ", length(s), " samples")
end
```

## See also

- [simulate with a flow file](simulate-flow.md)
