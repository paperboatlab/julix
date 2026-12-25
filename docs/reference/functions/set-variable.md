# set_variable!

Write a value into a flow file.

## Syntax

```julia
set_variable!(psf, name, value)
set_variable!(psf, name, value; station = true)
```

## Description

`set_variable!(psf, name, value)` sets the variable `name` of the flow in the file `psf`. The blocks that use this variable take the new value at the next run, in Julix and in [Simplicial](pb:simplicial/index). A variable that the flow doesn't have yet is added.

`set_variable!(psf, name, value; station = true)` sets a variable that the station brings along, for this flow only. The station itself stays as it is.

## Examples

### Try a gain, and look at the file

The flow `balance.psf` keeps a pole upright with controllers whose gains are variables of the station. [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]] says how to get both files. Work on a copy, because the function changes the file:

```julia
using JulixBase
st = Station("cart-pole.pst")
cp("balance.psf", "try.psf")
set_variable!("try.psf", "kp_theta", 80; station = true)
r = simulate(st, "try.psf")
maximum(abs, r["graph-x"].value)
```

```text
0.4236256674480905
```

With a gain of 80 N/rad the cart rolls 42 cm. With 45, the value of the station, it was 34 cm. A flow file is text, and the new value stands in it:

```julia
text = readlines("try.psf")
i = findfirst(contains("\"kp_theta\": "), text)
foreach(println, text[i:i+3])
```

```text
      "kp_theta": {
        "value": 80,
        "expr": null
      }
```

`expr` is the place of a formula, which a plain value doesn't have.

### Give the gains of a controller to a flow

A vector or a matrix becomes a matrix variable. This computes the gains of a state feedback with [[reference/functions/linearize|linearize]] and writes them as `K`:

```julia
using LinearAlgebra
A, B = linearize(st; x = zeros(4))
S = [B A*B A^2*B A^3*B]
K = [0 0 0 1] * (S \ ((A + 2I) * (A + 2.5I) * (A + 4I) * (A + 5I)))
set_variable!("try.psf", "K", round.(K; digits = 2))
```

```text
"try.psf"
```

In Simplicial, write `K` as the gain of a **Gain** block, and it uses these numbers.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `psf` | text | The flow file. |
| `name` | text | The name of the variable: letters, digits and `_`, and no digit at the start. |
| `value` | number, `true` or `false`, text, vector or matrix of numbers | The value. A vector becomes a matrix with one row. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `station` | `true`, `false` | `false` | Set a variable of the station. |

A variable that the flow has already, or sets already for the station, is found without `station = true`.

## Output arguments

The function gives back `psf`, the name of the file.

## Tips

- Simplicial reads a flow when it opens it. When a script has changed the file, open the flow there again.
- A variable that is a formula becomes the value that you give.
- *two variables are called kp_theta* at the next run means that you left out `station = true`. The flow then has a second variable with this name. Take it out in Simplicial.
- A station can set limits for its variables. A value outside them is refused at the next run, as in *kp_theta is 110, above its maximum 100*.

## See also

- **Functions:** [[reference/functions/simulate-flow|simulate (flow)]], [[reference/functions/linearize|linearize]]
- **Topics:** [[guides/run/run-a-flow#change-a-value-of-the-flow|Change a value of the flow]], [Use variables](pb:simplicial/guides/write/use-variables) in Simplicial
- **Tutorials:** [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]]
