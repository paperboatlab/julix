# Make a new script

A script is a text file with Julia code, and its name ends in `.jl`. Make one for each piece of work. It lies in your folder beside the data it reads, and it can use the variables that the folder's other scripts have made.

## Name the script

1. Press {kbd}`Ctrl N`, or the **New script** button at the top of **Files**.
2. Type a name, for example `pump`. Julix adds the `.jl`.
3. Press **Create**.

The script opens in its own tab. Its first line names the two most used keys, and its last line starts a [[guides/write/split-into-cells|cell]], a part of the script that you can run by itself.

> [!note] Picture: julix-new-script-first-cell
> **Shows:** a script just made, with the text every new script starts with.
> **State:** the folder `tank` open, with `tank.jl` and a subfolder `data`; Ctrl N pressed, `pump.jl` typed, **Create** clicked; `pump.jl` is open in a tab and selected in Files.
> **Labels:** 1 the New script button in Files, 2 the tab of the new script, 3 the line that starts its first cell.
> **Crop:** the Files and Script panels, side by side, down to a few lines below the script's text.
> **Alt:** Files with the new script pump.jl selected, and its first lines in the editor.
> **Caption:** A new script. The button (1) makes one, it opens in a tab (2), and its last line starts the first cell (3).

## Write and run it

Give the cell a title of your own and write your code below it:

```julia
## The flow of a pump
# Litres per minute at three speeds, in turns per minute
speed = [1200, 1500, 1800]
flow = 0.012 .* speed
```

Press {kbd}`F5`. Julia runs the script, and each line that made a value shows it at its right end: `[14.4, 18.0, 21.6]` for the flow.

You don't have to save. Julix writes the script to your folder as you pause, and before each run.

## Choose where it goes

A new script goes into the same folder as the script that is open. To put it somewhere else, right-click a folder in **Files** and choose **New script here**. **New folder**, beside **New script** at the top of **Files**, makes a folder first.

With no folder open, **New script** on the Start page asks where to save the script. Julix then opens the folder it lies in.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *No new script in …* | The folder is an example, which can't be changed. [[guides/organise/open-an-example\|Copy the example]] and work in the copy. |
| The script is called `pump-2.jl` | The folder already had a `pump.jl`, and Julix never writes over a file. Press {kbd}`F2` in **Files** to give one of them another name. |

## See also

- **Topics:** [[guides/write/edit-a-script|Edit a script]], [[guides/write/split-into-cells|Split a script into cells]], [[guides/organise/manage-files|Manage files]]
- **Tutorials:** [[getting-started|Getting started with Julix]]
