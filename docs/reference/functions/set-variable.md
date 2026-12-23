# set_variable!

Write a variable into a flow file.

## Syntax

```julia
set_variable!(psf, name, value)
set_variable!(psf, name, value; station = true)
```

## Description

Sets the flow's variable `name`. If the flow has it, its value is replaced, and a formula becomes this value. Else, in a format 1 file, the station variable the flow already overrides is updated. Else a new variable is added to the flow, or, with `station = true`, an override of the station's variable.

The file is rewritten whole, with its keys in their order.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `psf` | path | | The flow file. |
| `name` | letters, digits and `_`, not starting with a digit | | The variable's name. |
| `value` | number, `Bool`, text, vector or matrix of numbers | | A vector is written as one row. |
| `station` | `true`, `false` | `false` | Override a station's variable. |

## Outputs

The path `psf`.

## Example

```julia
using JulixBase
# an empty flow to write into; your own flow comes from Simplicial
write("control.psf", "{\"variables\": []}")

K = [12.5 1.2]
set_variable!("control.psf", "K", K)
print(read("control.psf", String))
```

The last line prints the file with the variable in it.

## See also

- [linearize](linearize.md)
- [With other apps](../../with-other-apps.md#simplicial)
