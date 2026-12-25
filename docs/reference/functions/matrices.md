# matrices

Read the matrices A, B, C and D of a linear station.

## Syntax

```julia
A, B, C, D = matrices(st)
```

## Description

`A, B, C, D = matrices(st)` gives the four matrices of a [[reference/functions/station|station]] that is linear by itself: $\dot x = Ax + Bu$ and $y = Cx + Du$. Such a station comes from Articula, when you export a model as a linear station. They are the numbers in the file, without rounding.

For every other station, use [[reference/functions/linearize|linearize]].

## Examples

### Design with the matrices of a motor

This is a model of a DC motor in Modelica, the language of [Articula](pb:articula/index):

```modelica
model Motor "A DC motor that turns a load"
  parameter Real R(unit = "Ohm") = 1.2 "Resistance of the winding";
  parameter Real L(unit = "H") = 0.005 "Inductance of the winding";
  parameter Real k(unit = "N.m/A") = 0.05 "Motor constant";
  parameter Real J(unit = "kg.m2") = 2e-4 "Inertia of motor and load";
  parameter Real b(unit = "N.m.s/rad") = 1e-4 "Friction";
  Modelica.Blocks.Interfaces.RealInput u(unit = "V") "Voltage";
  Modelica.Blocks.Interfaces.RealOutput w(unit = "rad/s", start = 0, fixed = true) "Speed";
  Modelica.Blocks.Interfaces.RealOutput i(unit = "A", start = 0, fixed = true) "Current";
equation
  L * der(i) = u - R * i - k * w;
  J * der(w) = k * i - b * w;
end Motor;
```

Save it as `Motor.mo`, and export it in a terminal:

```sh
articula export Motor.mo --model Motor --as linear-station --out motor-linear.pst
```

Then read the matrices in Julix:

```julia
using JulixBase
st = Station("motor-linear.pst")
A, B, C, D = matrices(st)
A
```

```text
2×2 Matrix{Float64}:
  -0.5   250.0
 -10.0  -240.0
```

`st.states` and `st.outputs` say which row is which:

```julia
st.states, st.outputs
```

```text
(["w", "i"], ["i", "w"])
```

With them you get the speed and the current that the motor settles at, for each volt:

```julia
gain = D - C * (A \ B)
```

```text
2×1 Matrix{Float64}:
  0.03816793893129771
 19.083969465648856
```

So the motor runs at 19.1 rad/s for each volt, and takes 0.038 A to overcome its friction.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `st` | [[reference/functions/station\|StationSystem]] | A linear station. Its `kind` is `:linear`. |

## Output arguments

| Argument | Size | Description |
| --- | --- | --- |
| `A` | states × states | How the states act on their derivatives. |
| `B` | states × inputs | How the inputs act on them. |
| `C` | outputs × states | How the states act on the outputs. |
| `D` | outputs × inputs | How the inputs act on the outputs directly. |

## Tips

- *isn't a linear system: linearize it* means that the station holds equations and no matrices. That is so for every station that isn't exported as linear, even when its equations are linear.
- The parameters of a linear station are the elements of its matrices. The resistance and the inertia are no longer there. To change them, export the model as a normal station and use `linearize(st; p = (R = 1.5,))`.

## See also

- **Functions:** [[reference/functions/linearize|linearize]], [[reference/functions/station|Station]]
- **Topics:** [Export a station](pb:articula/guides/share/export-a-station) from Articula
