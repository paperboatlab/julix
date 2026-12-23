# Errors

The errors JulixBase throws.

## Syntax

```julia
try
    load_results(path)
catch e
    e isa PbrRefused && println(e.reason)
end
```

## Description

| Error | Thrown when |
| --- | --- |
| `StationError` | A station package cannot be loaded or its module refuses a call. |
| `WasmtimeError` | The WebAssembly runtime fails. |
| `PbrRefused` | A results file breaks the container's rules. Its `reason` is `:not_container`, `:path`, `:link`, `:method` or `:version`. |
| `PbrError` | A file that is not results this library reads, or results that cannot be written. |

A wrong argument throws Julia's `ArgumentError` or `DimensionMismatch`. A file that is not there throws Julia's `SystemError`.

## Inputs or parameters

None.

## Outputs

None.

## Example

```julia
using JulixBase
try
    Station("missing.pst")
catch e
    showerror(stdout, e)
end
```

## See also

- [Troubleshooting](../../troubleshooting.md)
