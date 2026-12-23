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

> [!note] Screenshot placeholder: julix-edit-a-script-completion
> **Shows:** the editor with a completion list open.
> **State:** a script of the 02 Notebook example, copied to a folder, after a run; the caret after the first letters of `response`.
> **Label:** 1 completion list, 2 the foot with line, column and cell.
> **Crop:** the Script panel. Light and dark.

## Variations

- **Keys as in Vim or Helix:** choose {menu}`Edit > Editor keys` or {menu}`File > Settings… > Editor`.
- **The look of the editor:** theme, font, size, line height, tab size, wrapping, completion, brackets and lint are on {menu}`Settings > Editor`. See [Settings](../../reference/settings.md).
- **Save a copy:** choose {menu}`File > Save as…`.
- **A script changed outside Julix** (another editor, git) comes in as one step that {kbd}`Ctrl Z` takes back. If you have unsaved typing, Julix asks which to keep: see [Changed on disk](../../reference/interface.md#changed-on-disk).
- **Julia's docs for a name:** press {kbd}`F1` in the script.

## If it doesn't work

- **Nothing can be typed:** the folder is an example. See [Examples](../../concepts/examples.md).
- **The tab says the file is not text:** Julix opens only UTF-8 text.
- **There are no completions from your variables:** Julia has not started. Run something first.

## See also

- [Shortcuts](../../reference/shortcuts.md)
- [Run a script, a cell or a line](../run/run-code.md)
