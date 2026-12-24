# simulate (station)

Run a station with inputs that you give in Julia.

## Syntax

```julia
r = simulate(st)
r = simulate(st; u, duration)
r = simulate(st; p)
r = simulate(st; solver, dt, rtol, atol, max_step)
```

## Description

`r = simulate(st)` runs the [[reference/functions/station|station]] from its start state, with all inputs at 0 and with its own run settings.

`r = simulate(st; u, duration)` drives it with the input `u` for `duration` seconds.

`r = simulate(st; p)` runs it with other values of the parameters, for this run only.

`r = simulate(st; solver, …)` chooses how the equations are solved.

You can give all keywords together. To run a station inside a block diagram, with controllers around it, use [[reference/functions/simulate-flow|simulate (flow)]].

## Examples

The examples use `cart-pole.pst`, a pole on a cart that a force can push. [[tutorials/simulate-and-save#get-the-station|Get the station]] says how to make this file.

### Let the pole fall

Without an input, the force stays at 0:

```julia
using JulixBase, JulixPlot
st = Station("cart-pole.pst")
r = simulate(st; duration = 3)
```

```text
SystemRun(cart-pole: 58 steps to t = 3.0 s)
```

The run has one time series for each output. After three seconds, the angle is:

```julia
r["theta"](3)
```

```text
4.6207078338415455
```

### Push the cart for a moment

A table gives the input over time. `interpolation = :hold` makes it a pulse: 2.4 N until 0.2 seconds, and then nothing. Without it, the force would fall in a straight line between the two times.

```julia
push = (t = [0, 0.2], u = [2.4, 0.0], interpolation = :hold)
r = simulate(st; u = push, duration = 3)
lines(r; names = ["x", "theta"])
```

![The position of the cart, which rolls away, and the angle of the pole, which stays near zero for a while and then falls](../../../shots/julix-simulate-a-station-push-light.webp)

### Try several values of a parameter

How long does the pole take to fall to 45°, when it starts from 1, 2, 4 or 8 degrees?

```julia
for degrees in (1, 2, 4, 8)
    θ = simulate(st; p = (theta0 = deg2rad(degrees),), duration = 3, max_step = 0.01)["theta"]
    i = findfirst(>(π / 4), θ.value)
    println(degrees, "°: ", round(θ.t[i]; digits = 2), " s")
end
```

```text
1°: 1.14 s
2°: 0.97 s
4°: 0.79 s
8°: 0.62 s
```

Each doubling of the start saves 0.17 seconds, because a small angle grows exponentially: that is ln 2 divided by 3.97, the eigenvalue that [[reference/functions/linearize|linearize]] finds. `max_step` gives a sample at least every 0.01 seconds, so the time is read to two digits.

> [!example]- Check that the solver is accurate enough
> Run once more with a tighter tolerance, and see which digits change:
>
> ```julia
> for rtol in (1e-3, 1e-6, 1e-9)
>     fall = simulate(st; duration = 3, rtol)
>     println("rtol = ", rtol, ": ", fall["theta"](3), " in ", length(fall.t) - 1, " steps")
> end
> ```
>
> ```text
> rtol = 0.001: 4.620199767224701 in 51 steps
> rtol = 1.0e-6: 4.6207078338415455 in 57 steps
> rtol = 1.0e-9: 4.620720227051573 in 155 steps
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `st` | [[reference/functions/station\|StationSystem]] | The station. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `u` | number | `0` | Every input keeps this value. |
| | vector | | One value for each input. |
| | `(t = times, u = values)` | | A table. `values` is a vector for one input, or a matrix with a column for each input. Between two times the input follows a straight line, or stays at the earlier value with a third field `interpolation = :hold`. Outside the table it keeps the end values. |
| | function | | `u(t)` gives a number, or a vector with one value for each input. |
| `p` | named tuple or `Dict` | those of `st` | Parameters and their values, by name. |
| `duration` | number, 0 or more | the station's | How long to run, in seconds. |
| `solver` | `:rk45`, `:rk4`, `:rk2`, `:euler`, `:cvode`, `:ida`, `:discrete` | the station's | The method. `:rk45` and `:cvode` choose their steps by the tolerance. `:rk4`, `:rk2` and `:euler` take steps of `dt`. `:cvode` is for stiff equations. |
| `dt` | positive number | the station's | The step in seconds, for the methods with a fixed step. |
| `rtol`, `atol` | positive numbers | the station's | The relative and the absolute tolerance. |
| `max_step` | positive number | the station's | The longest step in seconds. |

[Run settings](pb:simplicial/reference/run-settings) in the Simplicial guide describes the solvers one by one.

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `r` | [[reference/functions/system-run\|SystemRun]] | The times and the outputs, and what was run. |

## Tips

- With numbers and tables as inputs, the run is the same as in Simplicial, to the last digit. With a function it says *not guaranteed*: [[concepts/stations-in-julia#when-the-numbers-are-the-same|Stations in Julia]] explains the difference.
- Give a jump as a table. A solver can't see a jump inside a function, and may step over it.
- The samples lie where the solver stepped. For even times, use [[reference/functions/resample|resample]]: `resample(r["theta"]; dt = 0.01)`.

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]]
- **Functions:** [[reference/functions/station|Station]], [[reference/functions/system-run|SystemRun]], [[reference/functions/simulate-flow|simulate (flow)]], [[reference/functions/ode-problem|ODEProblem]]
- **Tutorials:** [[tutorials/simulate-and-save|Simulate a station and keep the results]]
