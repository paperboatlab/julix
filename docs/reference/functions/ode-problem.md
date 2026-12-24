# ODEProblem

Solve a station with the solvers of Julia's SciML packages.

## Syntax

```julia
problem = ODEProblem(st; tspan)
problem = ODEProblem(st; tspan, u, p, x0)
```

## Description

`problem = ODEProblem(st; tspan)` makes a problem of the SciML packages from the [[reference/functions/station|station]] `st`. `solve` of these packages then follows it from `tspan[1]` to `tspan[2]`. The station computes the derivatives, and the solver is Julia's.

`problem = ODEProblem(st; tspan, u, p, x0)` also gives the inputs, other parameters, and another start state.

Use it for what [[reference/functions/simulate|simulate]] doesn't have: stopping at an event, a start state of your own, or one of the many other solvers. You need a package with a solver, such as OrdinaryDiffEqTsit5: `paperboat package add julia OrdinaryDiffEqTsit5`.

## Examples

### Stop when the pole passes 45°

[[tutorials/simulate-and-save#get-the-station|Get the station]] says where `cart-pole.pst` comes from. The third state of this station is the angle of the pole. The solver finds the time at which it is 45°, and stops there:

```julia
using JulixBase, OrdinaryDiffEqTsit5
st = Station("cart-pole.pst")
problem = ODEProblem(st; tspan = (0, 3))
at45 = ContinuousCallback((x, t, solver) -> x[3] - π / 4, terminate!)
run = solve(problem, Tsit5(); callback = at45, reltol = 1e-9, abstol = 1e-9)
run.t[end], run.u[end]
```

```text
(0.652233165095234, [-0.026699753359213856, -0.0948300229080531, 0.785398163397448, 2.9504178992217613])
```

The run ends at 0.652 seconds, with the four states at this moment.

### Start from a state of your own

`simulate` starts where the parameters of the station say. With `x0` you choose all states. Here the pole hangs down, at −180°, and gets a push of 7 rad/s. How close does it come to upright, in degrees?

```julia
swing = ODEProblem(st; x0 = [0, 0, -π, 7], tspan = (0, 2))
run = solve(swing, Tsit5(); saveat = 0.01)
rad2deg(maximum(x[3] for x in run.u))
```

```text
-56.53379249304785
```

It swings up to 57° from upright, and falls back.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `st` | [[reference/functions/station\|StationSystem]] | The station. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `tspan` | `(from, to)` | | The time in seconds. You have to give it. |
| `u` | number, vector, table or function | `0` | The inputs, as in [[reference/functions/simulate\|simulate (station)]]. |
| `p` | named tuple or `Dict` | those of `st` | Parameters, by name. |
| `x0` | vector | `st.x0` | The state at the start, in the order of `st.states`. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `problem` | `ODEProblem` | For `solve`. The solution has the times in `t` and the states in `u`. |

## Tips

- The solution has the states of the station, not its outputs. [[reference/functions/rhs|output]] computes the outputs of a state.
- The numbers aren't the ones of Simplicial to the last digit, because another solver takes the steps. [[concepts/stations-in-julia#when-the-numbers-are-the-same|Stations in Julia]] has more on this.
- For an input with jumps, give the solver their times: `solve(problem, Tsit5(); tstops = [0.2])`.

## See also

- **Functions:** [[reference/functions/simulate|simulate (station)]], [[reference/functions/rhs|rhs, output]]
- **Topics:** [[guides/run/use-a-package|Use a Julia package]]
