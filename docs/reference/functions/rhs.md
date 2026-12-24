# rhs, output

Compute the derivatives of the states, or the outputs, at one point.

## Syntax

```julia
dx = rhs(st, t, x, u)
y = output(st, t, x, u)
```

## Description

`dx = rhs(st, t, x, u)` is the right-hand side $f$ of the station's equations $\dot x = f(t, x, u)$: how fast each state changes at the time `t`, in the state `x`, with the inputs `u`.

`y = output(st, t, x, u)` is the function $g$ in $y = g(t, x, u)$.

The station computes both. Use them for a method that needs the equations and not a whole run, such as a search for an equilibrium, or a solver of your own.

## Examples

### Find the force that holds a pole for a moment

A pole leans by 0.12 rad on a cart that stands still. [[tutorials/simulate-and-save#get-the-station|Get the station]] says where `cart-pole.pst` comes from. The states are the position and the speed of the cart, and the angle of the pole and the speed of that angle:

```julia
using JulixBase
st = Station("cart-pole.pst")
x = [0, 0, 0.12, 0]
rhs(st, 0, x, [0.0])
```

```text
4-element Vector{Float64}:
  0.0
 -0.08522268696779788
  0.0
  1.8884798596448995
```

The last number is the acceleration of the angle: without a force, the pole falls. It grows in a straight line with the force, so two values are enough to find the force that makes it zero:

```julia
falls(force) = rhs(st, 0, x, [force])[4]
force = falls(0) / (falls(0) - falls(1))
```

```text
1.3011716278471959
```

### Close the loop with a controller

A run with [[reference/functions/simulate|simulate]] can't look at the states while it goes. With `rhs` you can write the loop yourself: here the force is $u = -Kx$, with the gains from the page [[reference/functions/linearize|linearize]]. A solver of the package OrdinaryDiffEqTsit5 follows it in time, for three poles that lean more and more:

```julia
using OrdinaryDiffEqTsit5, JulixPlot
K = [-6.97 -9.40 -60.19 -15.49]
loop(x, _, t) = rhs(st, t, x, -K * x)

fig = Figure(size = (640, 400))
ax = Axis(fig[1, 1]; xlabel = "t (s)", ylabel = "angle from upright (°)", limits = (0, 4, -60, 60))
for lean in (10, 25, 40)
    problem = ODEProblem(loop, [0, 0, deg2rad(lean), 0], (0, 4))
    run = solve(problem, Tsit5(); saveat = 0.01)
    lines!(ax, run.t, [rad2deg(x[3]) for x in run.u]; label = "$(lean)°")
end
axislegend(ax)
fig
```

![The angles of three poles: those that start at 10 and 25 degrees come upright, and the one from 40 degrees falls after two seconds](../../../shots/julix-rhs-closed-loop-light.webp)

The controller was designed for a pole near upright, and it still catches one that leans by 25°. For the one at 40° the cart needs more room than it has: it hits the end of its track after half a second, and the pole falls.

> [!example]- Read the outputs in a state
> A motor from Articula has the current and the speed as states, and gives the speed first. `output` needs no run to tell you so:
>
> ```julia
> motor = Station("motor.pst")
> motor.states, motor.outputs
> ```
>
> ```text
> (["i", "w"], ["w", "i"])
> ```
>
> ```julia
> output(motor, 0, [2.0, 150.0], [12.0])
> ```
>
> ```text
> 2-element Vector{Float64}:
>  150.0
>    2.0
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `st` | [[reference/functions/station\|StationSystem]] | The station. |
| `t` | number | The time in seconds. |
| `x` | vector | One value for each state, in the order of `st.states`. |
| `u` | vector | One value for each input, in the order of `st.inputs`. Leave it out for a station without inputs. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `dx` | `Vector{Float64}` | The derivative of each state. |
| `y` | `Vector{Float64}` | The value of each output, in the order of `st.outputs`. |

## Tips

- `u` is always a vector: `[2.4]`, not `2.4`.
- In some stations written in C++, the outputs follow the states only during a run. `output` then gives the values at the start, whatever `x` is. The cart-pole is one of them; stations from Articula are not.

## See also

- **Functions:** [[reference/functions/linearize|linearize]], [[reference/functions/ode-problem|ODEProblem]], [[reference/functions/simulate|simulate (station)]]
- **Concepts:** [[concepts/stations-in-julia#the-station-as-equations|The station as equations]]
