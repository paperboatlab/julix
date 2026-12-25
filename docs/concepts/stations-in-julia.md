# Stations in Julia

A station is a model that is ready to run: one `.pst` file with the equations of a machine, its parameters and their units. [Simplicial](pb:simplicial/index) runs it in a block diagram, and Julix runs the same file from a script. Both give the same numbers, because the station does the arithmetic and not the app.

## The station computes

Inside the file is a compiled program, a WebAssembly module. It has the equations of the model, the solver that follows them in time, and the mathematical functions that both need. Simplicial starts this program, passes the inputs in and takes the outputs back. JulixBase, the package that runs stations in Julia, does the same with the same settings.

![[diagrams/stations-in-julia-1.diagram.svg]]

*A station is made once, from C++ or from Modelica. Whoever runs it runs the same module.*

You can check it with a flow, a block diagram that Simplicial keeps in a file. Here Paperboat runs the flow of [[tutorials/balance-a-cart-pole|the cart-pole tutorial]] from a terminal and keeps the results. It knows the station once Simplicial has opened `cart-pole.pst`, as in the tutorial:

```sh
paperboat run balance.psf --results balance.pbr
```

And here Julia reads what the angle of the pole was at the end, and then runs the flow itself:

```julia
using JulixBase
load_results("balance.pbr")["graph-theta"].value[end]
```

```text
-0.002945992780034672
```

```julia
st = Station("cart-pole.pst")
simulate(st, "balance.psf")["graph-theta"].value[end]
```

```text
-0.002945992780034672
```

So you can look for the gains of a controller in Julia, write them into the flow, and see in Simplicial the run that you chose.

## The station as equations

In a script, a station is a system of equations:

$$\dot x = f(t, x, u), \qquad y = g(t, x, u)$$

$u$ are the inputs, such as a force or a voltage. $x$ are the states, the values that the solver follows, and $y$ are the outputs. How deep you go depends on what you want:

| You want | Use |
| --- | --- |
| the outputs for an input that you know | [[reference/functions/simulate\|simulate(st; u = …)]] |
| a run with controllers and other blocks | [[reference/functions/simulate-flow\|simulate(st, "flow.psf")]] |
| a linear model, to design a controller | [[reference/functions/linearize\|linearize(st)]] |
| the function $f$ itself, for a method of your own | [[reference/functions/rhs\|rhs(st, t, x, u)]] |
| a solver from Julia's own packages | [[reference/functions/ode-problem\|ODEProblem(st)]] |

## When the numbers are the same

They are the same to the last digit, on every computer, as long as the station computes all of the run:

| A run with | The same as in Simplicial? |
| --- | --- |
| a flow | yes |
| numbers or tables as inputs | yes |
| a Julia function as input | no, Julia computes the input |
| `ODEProblem` | no, the solver is Julia's |

A run in the third row says *not guaranteed* when you show it. That isn't an error. Its values can differ in the last digits, and by about the tolerance of the solver while the input is smooth. If the function jumps, the solver may step over the jump, and the difference is larger: give a jump as a table.

## What a station needs

The first `Station` of a file takes a second or two, because the module is compiled for your processor. Julia keeps the result, and the next call is several times faster.

A station that Articula exported with an FMU, a model as a library for one system, has no module. JulixBase doesn't run it, and its message has the command that exports the model again as a station with a module.

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [[guides/run/run-a-flow|Run a flow on a station]]
- **Concepts:** [Flows and stations](pb:simplicial/concepts/flows-and-stations) in Simplicial, [Stations](pb:articula/concepts/stations) in Articula
- **Functions:** [[reference/functions/station|Station]], [[reference/functions/index|All functions]]
