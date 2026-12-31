# Edit a script

Click a script in **Files** to open it, and type. The editor helps you while you write: it completes names, including those of your own variables, turns `\tau` into `τ`, and marks a mistake before you run the script.

## Complete a name

Type the first two letters of a name. A list opens with the names that fit: Julia's own, those of the packages you use, and the variables and functions your scripts have made. Press {kbd}`Tab` or {kbd}`Enter` to take the one that is marked, or go on typing.

Each row has a sign for what the name is, such as a function, a variable, a type, a module or a keyword. Beside the name stands the first sentence of its help. A variable of yours shows its type there, and a function of yours that has no help says how many methods it has.

![A list of names that start with res, each with a sign for its kind and a line of help, with the function response selected.](../../shots/julix-edit-a-script-completion-light.webp)

*Each row says what the name is and what it does. `response` is the script's own function, and it has no help yet.*

The list comes from the running [[concepts/folder-and-session|session]], so a variable you have only typed isn't in it until its line has run. {kbd}`Ctrl Space` opens the list by hand.

## Write Greek letters and symbols

Julia code can use the symbols of your formulas. Type a backslash and the name of the symbol, then press {kbd}`Tab`:

| Type | You get |
| --- | --- |
| `\tau` {kbd}`Tab` | `τ` |
| `\Delta` {kbd}`Tab` | `Δ` |
| `K\hat` {kbd}`Tab` | `K̂`, a name of its own beside `K` |
| `x\dot` {kbd}`Tab` | `ẋ` |
| `\le` {kbd}`Tab` | `≤`, the same as `<=` |
| `\approx` {kbd}`Tab` | `≈`, equal within rounding |

When you don't know the whole name, type its start: after `\al`, a list shows `\aleph`, `\allequal` and `\alpha` with their symbols. The names are Julia's own, and they work in the REPL too.

## Find and change text

Press {kbd}`Ctrl F` to find and replace. The fields open above the script: {kbd}`Enter` goes to the next match, and **replace all** changes every match at once.

These keys save the most typing:

| Key | What it does |
| --- | --- |
| {kbd}`Ctrl D` | Selects the word, and with each further press its next match. What you type replaces them all |
| {kbd}`Ctrl /` | Turns the selected lines into comments, or back |
| {kbd}`Alt Up`, {kbd}`Alt Down` | Moves the line up or down |
| {kbd}`Shift Alt Down` | Copies the line below itself |
| {kbd}`Ctrl Shift K` | Deletes the line |
| {kbd}`Tab`, {kbd}`Shift Tab` | Moves the selected lines in or out |

## Look up a function

Press {kbd}`F1` in the script and type a name, for example `searchsortedfirst`. Julia's documentation for it opens beside the list of matches, without a browser. The search covers Julia, the packages the session has loaded, and your own functions once they have run. Outside the script and the REPL, {kbd}`F1` opens [[reference/interface#julix-docs|Julix's docs]] instead.

## See mistakes as you type

Julix underlines what Julia couldn't read, such as a bracket that is never closed, and puts a red dot beside the line number. Point at the dot to read what is wrong. A name that doesn't exist isn't a mistake of this kind: Julia finds it when the line runs.

## Save and undo

What you type is saved as you pause, and before each run. Until then the script's tab has a dot. {kbd}`Ctrl S` saves at once, and {menu}`File > Save as…` keeps a copy under another name.

When a save has no answer after ten seconds, for example on a network drive that hangs, Julix says *Couldn't save tank.jl*, *no answer from Julix yet · the text stays in the editor*. The script counts as unsaved until the answer comes, and then a message says that it is saved. While a hub is shared, its scripts have no such limit: the tab keeps its dot until the script is written.

If you close Julix's window before some of your typing is saved, it asks *Save changes to swingup.jl?*, with **Save**, **Don't save** and **Cancel**. For more than one file the title gives their number, and their names stand below it. When a file can't be written, the window stays open and the question says why. When Julix runs in a tab of a browser, the browser shows a warning of its own, which names no file.

{kbd}`Ctrl Z` takes a change back and {kbd}`Ctrl Shift Z` does it again. Each open script has its own history.

When another editor or git changes an open script, Julix takes the new text in as one step, and {kbd}`Ctrl Z` brings yours back. If you have typed something that isn't saved yet, Julix asks whether to load the text from disk or keep yours.

## Tips

- The colours, the font, the tab size and the wrapping of long lines are in {menu}`File > Settings…`, under **Editor**. You can also turn completion and the marks for mistakes off there.
- If you know Vim or Helix, the **Edit** menu gives the editor their keys: **Editor keys: Vim** and **Editor keys: Helix**.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| You can't type in the script | It belongs to an example, which can't be changed. [[guides/organise/open-an-example\|Copy the example]] and work in the copy. |
| Symbols are completed, but no names | Julia hasn't started. Run something, or see [[troubleshooting\|Troubleshooting]]. |
| *Not a text file* | Julix edits UTF-8 text only. Open the file in the program that made it. |

## See also

- **Topics:** [[guides/write/split-into-cells|Split a script into cells]], [[guides/run/run-code|Run a script, a cell or a line]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/settings|Settings]]
