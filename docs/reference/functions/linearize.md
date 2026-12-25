# linearize

Get the linear model of a station close to one state.

## Syntax

```julia
A, B, C, D = linearize(st)
A, B, C, D = linearize(st; x, u)
A, B, C, D = linearize(st; p, t)
```

## Description

`A, B, C, D = linearize(st)` gives four matrices that describe how the [[reference/functions/station|station]] answers to small changes near its start state:

$$\Delta\dot x = A\,\Delta x + B\,\Delta u, \qquad \Delta y = C\,\Delta x + D\,\Delta u$$

`linearize(st; x, u)` does it near the state `x` with the inputs `u`. For a controller, take an equilibrium, a state in which nothing moves.

`linearize(st; p, t)` uses other values of the parameters, or another time.

Most methods for designing a controller start from these matrices.

## Examples

### Get the model of a motor

A DC motor has a winding with resistance $R$ and inductance $L$, a motor constant $k$, and an inertia $J$ with friction $b$:

```julia
using JulixBase, LinearAlgebra
motor = Station("motor.pst")
A, B, C, D = linearize(motor)
A
```

```text
2×2 Matrix{Float64}:
 -240.0  -10.0
  250.0   -0.5
```

The rows and columns have the order of `motor.states`: first the current, then the speed. So the first row is $-R/L$ and $-k/L$, and the second $k/J$ and $-b/J$. The eigenvalues say how fast the motor answers, here with 4 ms for the current and 87 ms for the speed:

```julia
-1 ./ eigvals(A)
```

```text
2-element Vector{Float64}:
 0.00436562928903958
 0.08742826384073141
```

`motor.pst` is [exported from Articula](pb:articula/guides/share/export-a-station) from the model on the page [[reference/functions/matrices|matrices]].

### Place the poles of a cart-pole

A pole on a cart falls, because one eigenvalue is positive. A force $u = -Kx$ on the cart can put all four where you want them. A state of zeros is the pole upright and the cart in the middle:

```julia
st = Station("cart-pole.pst")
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

Ackermann's formula gives the gains for the poles −2, −2.5, −4 and −5:

```julia
S = [B A*B A^2*B A^3*B]
K = [0 0 0 1] * (S \ ((A + 2I) * (A + 2.5I) * (A + 4I) * (A + 5I)))
```

```text
1×4 Matrix{Float64}:
 -6.96568  -9.40367  -60.1931  -15.4941
```

```julia
eigvals(A - B * K)
```

```text
4-element Vector{Float64}:
 -5.000000000000064
 -3.9999999999998543
 -2.5000000000001776
 -1.9999999999999063
```

The page [[reference/functions/rhs#close-the-loop-with-a-controller|rhs]] tries these gains on the station itself. With [[reference/functions/set-variable|set_variable!]] you write them into a flow for Simplicial. [[tutorials/simulate-and-save#get-the-station|Get the station]] says where `cart-pole.pst` comes from.

### See how far the linear model holds

A linear model is right near its point only. Let the pole fall from 0.12 rad, once with the station and once with the linear model, whose solution is $e^{At}x_0$:

```julia
using JulixPlot
fall = simulate(st; duration = 0.9)["theta"]
t = 0:0.01:0.9
linear = [(exp(A * τ) * [0, 0, 0.12, 0])[3] for τ in t]

fig, ax = lines(t, rad2deg.(linear); linestyle = :dash, label = "linear model")
lines!(ax, fall.t, rad2deg.(fall.value); label = "station")
ax.xlabel = "t (s)"; ax.ylabel = "angle from upright (°)"
axislegend(ax; position = :lt)
fig
```

![Two curves of a falling pole that lie on each other up to about 30 degrees and then part, the linear one rising faster](../../../shots/julix-linearize-compare-light.webp)

Up to 30° the two can't be told apart. Later the real pole falls more slowly than the linear model says.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `st` | [[reference/functions/station\|StationSystem]] | The station. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `x` | vector, one value for each state | `st.x0` | The state to linearize at. |
| `u` | number, or a vector with one value for each input | zeros | The inputs there. |
| `p` | named tuple or `Dict` | those of `st` | Other values for parameters. |
| `t` | number | `0.0` | The time in seconds. |

## Output arguments

| Argument | Size | Description |
| --- | --- | --- |
| `A` | states × states | How the states act on their derivatives. |
| `B` | states × inputs | How the inputs act on them. |
| `C` | outputs × states | How the states act on the outputs. |
| `D` | outputs × inputs | How the inputs act on the outputs directly. |

## Tips

- For a station that is linear by itself, you get [[reference/functions/matrices|its own matrices]], without rounding. For the others, JulixBase moves each state and each input a little to both sides and takes the difference. The matrices are the same to the last digit on every computer.
- `C` and `D` are zero for some stations written in C++, whose outputs follow the states only during a run. The cart-pole is one of them. Pick the states that you measure yourself: `C = [1 0 0 0; 0 0 1 0]`.
- At a stop, such as the end of a track, the station isn't smooth, and the matrices mean little.

## See also

- **Functions:** [[reference/functions/matrices|matrices]], [[reference/functions/rhs|rhs, output]], [[reference/functions/set-variable|set_variable!]]
- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [Export a linear model](pb:articula/guides/share/export-a-linear-model) from Articula
