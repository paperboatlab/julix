# Rename, move and undo in Files

Use this to tidy the folder, and take a step back when you need to.

## Steps

1. Right-click a file or folder in **Files** for its menu.
2. Press {kbd}`F2` to rename, or {kbd}`Del` to move to the trash. Drag a row onto a folder to move it.
3. To undo, press {kbd}`Ctrl Z` while **Files** has the focus, or press **Undo** in the notification.

## What you see when it worked

A notification says what was done, with **Undo**. A script open in a tab follows its rename, and what you typed in it is saved first.

> [!note] Screenshot placeholder: julix-manage-files-menu
> **Shows:** the Files panel with a script's menu open.
> **State:** a folder with scripts and a subfolder; a `.jl` right-clicked.
> **Label:** 1 New script, 2 New folder, 3 ⋯ with Collapse all, 4 the row's menu.
> **Crop:** the Files panel and menu. Light and dark.

## Variations

- **Choose several:** {kbd}`Ctrl` click, {kbd}`Shift` click, {kbd}`Shift Up`, {kbd}`Shift Down`, {kbd}`Space`, {kbd}`Ctrl A`. {kbd}`Escape` lets them go.
- **Redo:** {kbd}`Ctrl Shift Z` in **Files**. {menu}`Edit > Undo` names the step while **Files** has the focus; in the script it is the script's own undo.
- **Other actions** in a row's menu: **Duplicate**, **Copy path**, **Reveal in file manager**.
- **Deep folders:** folders start closed but the open script's, and the ones you open are kept for this folder or hub. A band over the tree names the folders above; click one to go up. A script you open another way is shown in the tree, and a renamed folder stays open.
- **Close every folder:** **Collapse all** in **⋯**.
- **Go up:** {kbd}`Left` or {kbd}`Backspace` goes to the folder above.
- **Restore from the trash:** choose **Trash** in **⋯**, then **Restore**. A folder keeps things 30 days, in `.julix/trash/`; a hub's trash is its own, shared with Malachite.
- **Many files:** a drag of a folder with more than 100 files asks first.

Undo, the trash and choosing several are the same in every app: [Files](pb:paperboat/reference/interface#files).

## If it doesn't work

- **An undo would overwrite something:** it says why and changes nothing.
- **Nothing can be changed:** the folder is an example.

## See also

- [Interface: Files](../../reference/interface.md#files)
