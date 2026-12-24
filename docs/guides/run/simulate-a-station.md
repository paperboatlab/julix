# Simulate a station

Run a **station**, a compiled model in one `.pst` file, from a script. You choose the inputs and the parameters, and get the outputs as time series. [Simplicial](pb:simplicial/index) and [Articula](pb:articula/index) make stations, and a run in Julix gives the same numbers as one there.

[[guides/run/install-julixbase|Install JulixBase]] once before you start. The examples use `cart-pole.pst`, a cart with a pole that stands on it; [[tutorials/simulate-and-save#get-the-station|Get the station]] says how to make this file.

## Load the station

```julia
using JulixBase, JulixPlot
st = Station("cart-pole.pst")
```

```text
StationSystem("cart-pole" of 02-cart-pole-cpp: 4 states, 1 inputs, 4 outputs, ode)
  states: x1, x2, x3, x4
  inputs: force [N]
  outputs: x [m], v [m/s], theta [rad], omega [rad/s]
  parameters: cart_mass [kg], pole_mass [kg], pole_length [m], max_force [N], x0 [m], theta0 [rad]
```

The list says what you can give and what you get. In a script, `st.inputs`, `st.outputs` and `st.parameters` are the names, and `st.p` has the values of the parameters.

## Run it with an input

`u` is what drives the station. The pole starts a little tilted, so this push moves the cart under it, with 2.4 N for two tenths of a second:

```julia
push = (t = [0, 0.2], u = [2.4, 0.0], interpolation = :hold)
r = simulate(st; u = push, duration = 3)
```

```text
SystemRun(cart-pole: 55 steps to t = 3.0 s)
```

`lines` draws the outputs under each other, all of them or those in `names`:

```julia
lines(r; names = ["x", "theta"])
```

![The position of the cart, which rolls away, and the angle of the pole, which stays near zero for a while and then falls](../../shots/julix-simulate-a-station-push-light.webp)

The pole stays up for a second and a half, and lies flat after two. Without the push it lies flat after 0.85 seconds.

An input can have one of these forms:

| `u` | The input |
| --- | --- |
| `2.4` | stays at this value; without `u`, it is 0 |
| `[2.4, 0.0]` | one value for each input, for a station with several |
| `(t = [0, 1, 2], u = [0, 5, 5])` | goes through these points in straight lines; with `interpolation = :hold` it goes in steps |
| `t -> 5sin(2t)` | a Julia function of the time |

Give a jump as a table, not as a function: the solver stops at the times of a table, but it can't see a jump inside a function. A run with a function says *not guaranteed*, because Julia and not the station computes those values. An input that depends on the outputs, such as a controller, belongs in a flow: [[guides/run/run-a-flow|Run a flow on a station]].

## Take the results out

`r["theta"]` is one output as a [[concepts/time-series|time series]] with its unit. Call it with a time to get its value there, here the angle after one second in degrees:

```julia
θ = r["theta"]
rad2deg(θ(1))
```

```text
-1.77797854999241
```

`keys(r)` lists the names. The run is also a table, so `DataFrame(r)` makes a data frame of it, and [[reference/functions/save-results|save_results]] writes it to a results file: `save_results("push.pbr", r)`.

## Change the parameters

Give `p` the names and the new values. In `simulate` they count for one run, in `Station` for every run of that station:

```julia
long = Station("cart-pole.pst"; p = (pole_length = 2.0, theta0 = 0.05))
simulate(long; duration = 3)
```

```text
SystemRun(cart-pole: 54 steps to t = 3.0 s)
```

## Choose the solver

Without other settings, a run uses those of the station. `solver` names another method, and `dt` its step in seconds:

```julia
simulate(st; u = push, duration = 3, solver = :rk4, dt = 0.001)
```

```text
SystemRun(cart-pole: 3001 steps to t = 3.0 s)
```

[[reference/functions/simulate|simulate (station)]] lists the solvers and the tolerances.

## Get the linear model

Methods for designing a controller want a linear model. `linearize` gives its matrices near the state `x`. For the cart-pole, a state of zeros is the pole standing still in the middle:

```julia
using LinearAlgebra
A, B = linearize(st; x = zeros(4))
eigvals(A)
```

```text
4-element Vector{Float64}:
 -3.973878120560968
  0.0
  0.0
  3.973878120560968
```

One of the eigenvalues is positive, so the pole doesn't stay up by itself. [[reference/functions/linearize|linearize]] goes on from here to a controller.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A parameter in `p` has no effect | A name that the station doesn't have is passed over. Compare it with `st.parameters`. |
| *It runs an FMU* | JulixBase runs stations that have their own compiled module. Export the model again from Articula, as the message says. |
| *… has several object types …: give type = …* | The station holds more than one model. Name one: `Station("file.pst"; type = "…")`. |
| *… isn't a linear system: linearize it* | `matrices` is for linear stations. Use `linearize` for the others. |
| *u has 2 values; the system has 1* | Give one value for each name in `st.inputs`. |

## See also

- **Topics:** [[guides/run/run-a-flow|Run a flow on a station]], [[guides/share/save-results|Save results]], [Create a station](pb:simplicial/guides/stations/create-a-station), [Export a station from a Modelica model](pb:articula/guides/share/export-a-station)
- **Functions:** [[reference/functions/station|Station]], [[reference/functions/simulate|simulate (station)]], [[reference/functions/linearize|linearize]], [[reference/functions/system-run|SystemRun]]
- **Concepts:** [[concepts/stations-in-julia|Stations in Julia]]
- **Tutorials:** [[tutorials/simulate-and-save|Simulate a station and keep the results]]
