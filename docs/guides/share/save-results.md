# Save results to a file

Use this to keep numbers, with their units and what made them, in a `.pbr` file that every Paperboat app reads.

## Before you start

[Install JulixBase](../run/install-julixbase.md).

## Steps

1. In a script, make the data:

   ```julia
   using JulixBase
   t = 0:0.01:1
   x = 1 .- exp.(-5t)
   ```

2. Write the file:

   ```julia
   save_results("runs/step.pbr", (t = t, x = x); units = Dict("x" => "m"), title = "Step")
   ```

3. Run the script.

## What you see when it worked

`runs/step.pbr` appears in **Files**.

## Variations

- **A station's run:** `save_results("run.pbr", r)` keeps its settings and station too.
- **A Board:** **Save board as…** in the Board's **⋯** writes its cards.
- **Read it back:** `load_results("runs/step.pbr")`.

## If it doesn't work

- **The folder does not exist:** make it with `mkpath("runs")`.
- **A `.pbr` opens nothing in the editor:** it is not text. One saved from a Board opens again as a Board: see [the message](../../reference/messages.md#julix.msg.results-file).

## See also

- [save_results](../../reference/functions/save-results.md)
- [load_results](../../reference/functions/load-results.md)
