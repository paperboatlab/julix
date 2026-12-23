# clear, clc

Empty the session, or clear the REPL, from a script.

## Syntax

```julia
clear()
clc()
```

## Description

`clear()` removes every variable from the session before the next statement. Julia keeps running and the rest of the run goes on. `clc()` clears the REPL, the output of earlier runs included.

Julix reads both itself, so no package is needed. Each must be a statement alone at the start of its line. A comment may follow it. Figures already drawn stay.

A debug run does not stop to clear at `clear()`.

## Inputs or parameters

None. `clear(:x)`, which drops some names only, does not work in Julix.

## Outputs

None.

## Example

```julia
clc()
clear()
x = 1:10
```

## See also

- [Stop a run or restart Julia](../../guides/run/stop-or-restart.md)
