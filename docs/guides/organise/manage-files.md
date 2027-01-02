# Manage files

The **Files** panel shows your folder: scripts, data, and the files of other apps. You make, move, rename and delete files in it, and you can undo every step. This page tidies up a folder with a few keys.

## Tidy up a folder

Suppose the folder `tank` has the scripts `tank.jl`, `pump.jl` and `signal.jl`, and the measurement `level.csv` beside them. {kbd}`Ctrl Shift E` puts the keyboard into **Files**.

1. Press the **New folder** button at the top of **Files**, type `data`, and create it.
2. Drag `level.csv` onto the folder `data`.
3. Select `pump.jl`, press {kbd}`F2`, and name it `pump-curves.jl`. When the script is open in a tab, the tab takes the new name.
4. Select `signal.jl` and press {kbd}`Del`. The file goes to the trash.

After each step a notification says what was done and offers **Undo**. You can also press {kbd}`Ctrl Z` while the keyboard is in **Files**: each press takes back one step, and {kbd}`Ctrl Shift Z` does it again.

![The Files panel with the menu of the script pump.jl.](../../shots/julix-manage-files-menu-light.webp)

*Files. Two buttons at the top make a script (1) and a folder (2). The ⋮ menu (3) has undo, redo and the trash. A right click on a file shows what you can do with it (4).*

A script that reads a file has to know its new place. After step 2, `readdlm("level.csv")` in your script becomes `readdlm("data/level.csv")`.

## Work on several files at once

Click the first file, and then the others with {kbd}`Ctrl` held down, or the last one with {kbd}`Shift` held down for all between them. A drag, {kbd}`Del` or a right click then works on all of them.

## Add files from your computer

Drag files or folders from your file manager onto a folder in **Files**, and Julix copies them there. A closed folder opens while you hold them over it. The row of a file stands for its folder, and the space below the last row for the top.

A file that is there already stays as it is, and the new one gets the next free name: `level.csv` becomes `level 2.csv`. A message says what was added, such as *2 files added to data*, and offers **Undo**. {kbd}`Ctrl Z` takes it back too, while the keyboard is in **Files**.

## Get a file back

The trash keeps deleted files. Choose **Trash** in the **⋮** menu of **Files**, and press **Restore** on the file. It goes back to where it was.

A folder keeps its trash for 30 days, a hub as long as its settings say. [Get back what you deleted](pb:paperboat/guides/organise/trash) in the Paperboat guide says more; the trash is the same in every app.

## Look at a part

A click on a mesh file, `.stl`, `.obj` or `.ply`, shows the part in the **Figure** panel as a 3D figure that you can turn and zoom. There is nothing to install. The line that draws it stands in the REPL, for a script of yours; [[guides/see-results/draw-a-figure#draw-a-part-from-a-file|Draw a part from a file]] shows both.

Julia does the drawing. In a folder where it hasn't started yet, Julix asks first: press **Start Julia**.

## Look at a results file

A click on a results file, `.pbr`, loads it as a variable, and the **Workspace** lists its signals with a small curve each. In a folder where Julia isn't running, Julix asks first: press **Load as a variable**. [[guides/see-results/look-at-a-results-file|Look at a results file]] has the rest.

## Open the files of other apps

A click on a note, a flow or a model shows a preview of it, with a button that opens it in its own app. To go to the app at once, choose **Straight to the app** in the [[reference/settings|Settings]], under **Other apps**. Pictures show in Julix.

**Copy path** in a file's menu gives you its path inside the folder, ready to paste into a script.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| Undo says that something is in the way | Another file has the old name now. Rename that one, and undo again. Nothing was overwritten. |
| **Rename…** and **Move to trash** are grey | The folder is an example, which can't be changed. [[guides/organise/open-an-example\|Copy it]] first. |
| *Couldn't add …* | The message says why. A file over 2 GiB is refused at once, so copy a larger one with your file manager. Nothing goes into `.git`, `.paperboat` or `.julix`, and a guest of a [[concepts/shared-hubs\|shared hub]] can't add a name that begins with a dot. |
| Nothing lights up under what you drag | The folder is an [[guides/organise/open-an-example\|example]], which can't be changed. |
| A file is missing in **Files** | **Files** leaves out names that begin with a dot, such as `.julix`, where Julix keeps figures and Boards. |
| {kbd}`Ctrl Z` changed the script | The keyboard was in the script. Click in **Files** first. |

## See also

- **Topics:** [[guides/write/new-script|Make a new script]], [[guides/share/write-files|Read and write files from a script]], and [Manage files](pb:paperboat/guides/organise/files) in the Paperboat guide, for what is the same in every app
- **Reference:** [[reference/interface#files|Interface: Files]]
