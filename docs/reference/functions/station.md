# Station

Load a station, a compiled model in a `.pst` file.

## Syntax

```julia
st = Station(path)
st = Station(path; p)
st = Station(path; type)
```

## Description

`st = Station(path)` reads a [[concepts/stations-in-julia|station]] that Simplicial or Articula made, and gives you its model as a system of equations with states, inputs and outputs.

`st = Station(path; p)` gives other values to its parameters. They stay with `st`, for every run.

`st = Station(path; type)` names the model that you want, when the station holds several.

The first time, the station is compiled for your processor, which takes a second or two. After that, the same file loads several times faster.

## Examples

The examples use `cart-pole.pst`, a cart with a pole on it. [[tutorials/simulate-and-save#get-the-station|Get the station]] says how to make this file.

### See what a station has

```julia
using JulixBase
st = Station("cart-pole.pst")
```

```text
StationSystem("cart-pole" of 02-cart-pole-cpp: 4 states, 1 inputs, 4 outputs, ode)
  states: x1, x2, x3, x4
  inputs: force [N]
  outputs: x [m], v [m/s], theta [rad], omega [rad/s]
  parameters: cart_mass [kg], pole_mass [kg], pole_length [m], max_force [N], x0 [m], theta0 [rad]
```

The names come with their units. In a script, you find them in the fields of `st`:

```julia
st.outputs
```

```text
4-element Vector{String}:
 "x"
 "v"
 "theta"
 "omega"
```

### Change the parameters

Make the pole two metres long and let it start closer to upright. `st.p` has the values in the order of `st.parameters`:

```julia
long = Station("cart-pole.pst"; p = (pole_length = 2.0, theta0 = 0.05))
for (name, value) in zip(long.parameters, long.p)
    println(rpad(name, 12), value, " ", long.units[name])
end
```

```text
cart_mass   1.0 kg
pole_mass   0.1 kg
pole_length 2.0 m
max_force   25.0 N
x0          0.0 m
theta0      0.05 rad
```

`st` still has the pole of one metre. You can use both side by side.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `path` | text | The `.pst` file. A name without a folder is a file beside the script. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `p` | named tuple or `Dict` | the values in the file | Parameters and their values, by name. |
| `type` | text | | The model to take from a station with several. |

## Output arguments

`st` is a `StationSystem` with these fields:

| Field | Description |
| --- | --- |
| `states`, `inputs`, `outputs`, `parameters` | The names, in the order in which every vector has them |
| `discrete` | The names of the states that change in steps |
| `units` | The units, by name: `st.units["theta"]` |
| `x0` | The state at the start |
| `p` | The values of the parameters |
| `kind` | `:linear` for a station that is four matrices, `:ode` for every other |

## Tips

- A name in `p` that the station doesn't have is passed over without a word. Compare it with `st.parameters`.
- A station without models of its own, or a flow for several of them, runs with `simulate(JulixBase.load_station(path), "flow.psf")`: see [[reference/functions/simulate-flow|simulate (flow)]].
- A station that runs an FMU can't be loaded. The message has the command that exports the model again from Articula.

## See also

- **Functions:** [[reference/functions/simulate|simulate (station)]], [[reference/functions/linearize|linearize]], [[reference/functions/rhs|rhs, output]]
- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [Create a station](pb:simplicial/guides/stations/create-a-station)
