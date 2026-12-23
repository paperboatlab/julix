# Edit a script

Use this to change the text of a script.

## Steps

1. Click a script in **Files**.
2. Type. The script is saved as you pause, and before every run.
3. Press {kbd}`Tab` or accept a completion to finish a name.
4. Press {kbd}`Ctrl F` to find and replace.
5. Press {kbd}`Ctrl /` to comment or uncomment the selected lines.
6. Press {kbd}`Ctrl Z` to undo and {kbd}`Ctrl Shift Z` to redo.

## What you see when it worked

An unsaved script has a dot on its tab, which goes once it is saved. The foot of the editor shows the line, the column and the cell.

> [!note] Picture: julix-edit-a-script-completion
> **Shows:** the editor with the list of completions open.
> **State:** `tank.jl` from the page *Getting started with Julix*, run once; below its last line `res` typed, the list open with `response` first.
> **Labels:** 1 the list, 2 the kind of a name and what it is.
> **Crop:** the lower part of the script with the list, and the foot of the editor.
> **Alt:** A list of names that start with res below the cursor, the function response first.
> **Caption:** Completions come from the session as well as from Julia: `response` is the function this script defined.

## Variations

- **Keys as in Vim or Helix:** choose {menu}`Edit > Editor keys` or {menu}`File > Settings… > Editor`.
- **The look of the editor:** theme, font, size, line height, tab size, wrapping, completion, brackets and lint are on {menu}`Settings > Editor`. See [Settings](../../reference/settings.md).
- **Save a copy:** choose {menu}`File > Save as…`.
- **A script changed outside Julix** (another editor, git) comes in as one step that {kbd}`Ctrl Z` takes back. If you have unsaved typing, Julix asks which to keep: see [Changed on disk](../../reference/interface.md#changed-on-disk).
- **Julia's docs for a name:** press {kbd}`F1` in the script.

## If it doesn't work

- **Nothing can be typed:** the folder is an example. See [[guides/organise/open-an-example|Open an example]].
- **The tab says the file is not text:** Julix opens only UTF-8 text.
- **There are no completions from your variables:** Julia has not started. Run something first.

## See also

- [Shortcuts](../../reference/shortcuts.md)
- [Run a script, a cell or a line](../run/run-code.md)
