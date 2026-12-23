# Station

Load a station package (`.pst`) as a dynamical system.

## Syntax

```julia
st = Station(path)
st = Station(path; p, type)
```

## Description

A station package carries its model as a WebAssembly module. JulixBase runs that module, the same file Simplicial runs. The file is read and its module compiled once; calling again with the same file is quick.

The system is `dx/dt = f(t, x, u)` and `y = g(t, x, u)`. A station that runs an FMU has no module and is refused with the command that exports it again.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `path` | text | | The `.pst` file. |
| `p` | named tuple or `Dict` | the model's defaults | Parameters by name. |
| `type` | text | | The model, needed when the station has several. |

## Outputs

A `StationSystem` with these fields:

| Field | Meaning |
| --- | --- |
| `states`, `inputs`, `outputs`, `parameters`, `discrete` | Their names, in the order every vector uses. |
| `units` | Unit by name. |
| `kind` | `:ode` or `:linear`. |
| `x0` | The initial state. |
| `p` | The parameters' values. |

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase

st = Station("model.pst")
st.states
st.outputs
```

The path is relative to the script's folder.

## See also

- [simulate](simulate.md)
- [linearize](linearize.md)
- [Stations](../../concepts/stations-in-julia.md)
