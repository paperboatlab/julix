# Errors

What the functions of JulixBase throw when something is wrong, and how a script can go on.

## Description

An error stops the script, and its message says what to change. When the script should go on, catch the error with Julia's `try` and `catch`. JulixBase has four kinds of its own:

| Error | Thrown when |
| --- | --- |
| `StationError` | A file isn't a [[concepts/stations-in-julia\|station]] or a flow, the flow isn't there, or the station refuses what a script asks of it |
| `PbrRefused` | A file isn't a results file, or it is broken |
| `PbrError` | A file from another app isn't one with results, a table in it is broken, or data can't be saved as results |
| `WasmtimeError` | The program that runs the compiled model of a station fails |

For the rest JulixBase uses Julia's errors:

| Error | Thrown when |
| --- | --- |
| `SystemError` | The file isn't there |
| `ArgumentError` | An argument has a value that the function doesn't take, such as a parameter that the station doesn't have |
| `DimensionMismatch` | A vector has the wrong number of values |
| `KeyError` | A run or a results file has no signal of this name |

## Examples

### Go on when one file can't be read

A folder has the results of a night. One file is broken, and one is missing. This loop reads those that it can:

```julia
using JulixBase
save_results("run-1.pbr", Series([0, 1], [0.0, 2.5]; name = "level"))
write("run-2.pbr", "the disk was full")
for file in ["run-1.pbr", "run-2.pbr", "run-3.pbr"]
    try
        r = load_results(file)
        println(file, ": level ", r["level"].value[end])
    catch e
        e isa Union{PbrRefused, PbrError, SystemError} || rethrow()
        println(file, ": left out, ", typeof(e))
    end
end
```

```text
run-1.pbr: level 2.5
run-2.pbr: left out, PbrRefused
run-3.pbr: left out, SystemError
```

`rethrow()` passes on every other error, so that a mistake in the script itself still shows.

### Ask why a file was refused

`PbrRefused` has a field `reason` beside its message:

```julia
try
    load_results("run-2.pbr")
catch e
    e.reason
end
```

```text
:not_container
```

## Reasons of PbrRefused

| `reason` | Cause |
| --- | --- |
| `:not_container` | It is another kind of file, or it was cut off while it was copied |
| `:version` | A newer Paperboat wrote the file |
| `:path` | A name in the file leads out of the file, or it is there twice |
| `:link` | The file has a symbolic link in it |
| `:method` | A part of the file is encrypted or compressed in an unusual way |

## See also

- **Functions:** [[reference/functions/load-results|load_results]], [[reference/functions/station|Station]]
- **Topics:** [[guides/run/debug-a-script|Debug a script]]
- **Reference:** [[reference/messages|Messages]], [[troubleshooting|Troubleshooting]]
