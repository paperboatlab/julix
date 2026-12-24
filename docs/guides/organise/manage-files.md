# Manage files

The **Files** panel shows your folder: scripts, data, and the files of other apps. You make, move, rename and delete files in it, and you can undo every step. This page tidies up a folder with a few keys.

## Tidy up a folder

Suppose the folder `tank` has the scripts `tank.jl`, `pump.jl` and `signal.jl`, and the measurement `level.csv` beside them. {kbd}`Ctrl Shift E` puts the keyboard into **Files**.

1. Press the **New folder** button at the top of **Files**, type `data`, and create it.
2. Drag `level.csv` onto the folder `data`.
3. Select `pump.jl`, press {kbd}`F2`, and name it `pump-curves.jl`. When the script is open in a tab, the tab takes the new name.
4. Select `signal.jl` and press {kbd}`Del`. The file goes to the trash.

After each step a notification says what was done and offers **Undo**. You can also press {kbd}`Ctrl Z` while the keyboard is in **Files**: each press takes back one step, and {kbd}`Ctrl Shift Z` does it again.

> [!note] Picture: julix-manage-files-menu
> **Shows:** Files with the menu of a script open.
> **State:** the folder `tank` with `tank.jl`, `pump.jl`, `signal.jl`, `level.csv` and a folder `data`; right click on `pump.jl`.
> **Labels:** 1 New script, 2 New folder, 3 the ⋯ menu, 4 the menu of the file.
> **Crop:** the Files panel and the menu.
> **Alt:** The Files panel with the menu of the script pump.jl.
> **Caption:** Files. Two buttons at the top make a script (1) and a folder (2). The ⋯ menu (3) has undo, redo and the trash. A right click on a file shows what you can do with it (4).

A script that reads a file has to know its new place. After step 2, `readdlm("level.csv")` in your script becomes `readdlm("data/level.csv")`.

## Work on several files at once

Click the first file, and then the others with {kbd}`Ctrl` held down, or the last one with {kbd}`Shift` held down for all between them. A drag, {kbd}`Del` or a right click then works on all of them.

## Get a file back

The trash keeps deleted files. Choose **Trash** in the **⋯** menu of **Files**, and press **Restore** on the file. It goes back to where it was.

A folder keeps its trash for 30 days, a hub as long as its settings say. [Get back what you deleted](pb:paperboat/guides/organise/trash) in the Paperboat guide says more; the trash is the same in every app.

## Open the files of other apps

A click on a note, a flow or a model shows a preview of it, with a button that opens it in its own app. To go to the app at once, choose **Straight to the app** in the [[reference/settings|Settings]], under **Other apps**. Pictures show in Julix.

**Copy path** in a file's menu gives you its path inside the folder, ready to paste into a script.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| Undo says that something is in the way | Another file has the old name now. Rename that one, and undo again. Nothing was overwritten. |
| **Rename…** and **Move to trash** are grey | The folder is an example, which can't be changed. [[guides/organise/open-an-example\|Copy it]] first. |
| A file is missing in **Files** | **Files** leaves out names that begin with a dot, such as `.julix`, where Julix keeps figures and Boards. |
| {kbd}`Ctrl Z` changed the script | The keyboard was in the script. Click in **Files** first. |

## See also

- **Topics:** [[guides/write/new-script|Make a new script]], [[guides/share/write-files|Read and write files from a script]], and [Manage files](pb:paperboat/guides/organise/files) in the Paperboat guide, for what is the same in every app
- **Reference:** [[reference/interface#files|Interface: Files]]
