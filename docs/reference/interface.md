---
help: ["julix.page.start#start", "julix.panel.files#files", "julix.panel.script#script", "julix.panel.figure#figure", "julix.panel.board#board", "julix.panel.run-notch#run-controls", "julix.panel.console#repl", "julix.panel.workspace#workspace", "julix.dialog.search#search-ctrl-k", "julix.dialog.settings#settings", "julix.dialog.help#help", "julix.dialog.about#about-julix", "julix.dialog.server-gone#julix-stopped", "julix.dialog.new-script#new-script", "julix.dialog.new-folder#new-folder", "julix.dialog.rename#rename", "julix.dialog.move-folder#move-a-large-folder", "julix.dialog.trash#trash", "julix.dialog.unsaved#save-changes", "julix.dialog.changed-on-disk#changed-on-disk", "julix.dialog.open-file#open-a-file", "julix.dialog.open-from-hub#open-from-the-hub", "julix.dialog.save-to-hub#save-as-in-the-hub", "julix.dialog.typed-path#type-a-path", "julix.dialog.app-switcher#switch-app", "julix.dialog.example-offer#open-an-example-of-a-package-you-don-t-have", "julix.dialog.make-package#make-a-package-from-these", "julix.dialog.breakpoint-condition#breakpoint-condition", "julix.dialog.save-figure#save-the-figure"]
---

# Interface

Every part of the Julix window in the order you see it, then every dialog. Press {kbd}`F1` with the focus in a panel or dialog to open its section here.

> [!note] Screenshot placeholder: julix-interface-window
> **Shows:** the whole window with all panels.
> **State:** the 02 Notebook example copied to a folder and run.
> **Label:** 1 menu bar, 2 folder or hub name, 3 runtimes key, 4 notifications, 5 Board key, 6 panels key, 7 Files, 8 Script, 9 run controls, 10 Figure, 11 REPL, 12 Workspace.
> **Crop:** whole window 1440x900. Light and dark.

## F1

{kbd}`F1` opens help for where you are:

- **On a panel or dialog**, its section on this page.
- **In the script or the REPL line**, or with nothing focused, Julia's docs: see [Help](#help).

A notification's **Learn more** opens its entry in [Messages](messages.md).

## The bar

Across the top, left to right:

- **The menus**: **File**, **Edit**, **View**, **Kernel**, **Help**. In a narrow window they fold into one key.
- **The folder or hub**: a folder's name opens a menu (**Open folder…**, **Open recent**, **Connect to a hub…**, **Reveal in file manager**, **Close folder**). A hub's key opens the Hubs window. The name also shows **Files** ({kbd}`Ctrl Shift E`).
- **The runtimes key**: the Julia session, what it runs, and **Interrupt** and **Restart**.
- **Notifications**: what Julix told you, newest first.
- **Board**: the Board in place of the script ({kbd}`Alt B`).
- **The panels key**: shows and hides the panels.

The bar is the same in every Paperboat app: [the bar](pb:paperboat/reference/interface#the-bar).

## Start

The window with no folder open: **Open folder…**, **Open file…**, **New script**, **Connect to a hub…** (with Malachite), and recent folders, hubs and files. Drop a folder or a file on it to open it. See [the Start page](pb:paperboat/reference/interface#start).

## Files

The folder's files as a tree, with their count.

- **The head's keys**: **New script** ({kbd}`Ctrl N`), **New folder**, **⋯** (**Collapse all**, undo, redo and **Trash**), and the key that hides the panel ({kbd}`Ctrl B`).
- **A click** opens a script in the preview tab; a double click keeps it open.
- **A script's menu**: **Open**, **Open to the side**, **Run**, **Rename…**, **Duplicate**, **Copy path**, **Reveal in file manager**, **Make a package from these…**, **Move to trash**. A folder's menu has **New script here** and **New folder here** as well. A file another app opens has **Open in** that app. A web page has **Open in browser**.
- **Choosing several**: {kbd}`Ctrl` click, {kbd}`Shift` click, {kbd}`Shift Up`, {kbd}`Shift Down`, {kbd}`Space`, {kbd}`Ctrl A`; {kbd}`Escape` lets go.
- **The foot**: the folder's path, or *history kept by Malachite* in a hub.

In an example the tree only opens files and copies paths; **⋯** has **Collapse all**. See [Manage files](../guides/organise/manage-files.md).

## Script

The open scripts and the editor.

- **Tabs**: one for each open script. A preview tab has its name in italics and the next one replaces it; typing, a run, a double click, **Pin** or **Keep open** keeps it. Up to twelve kept tabs stay open. A running script's tab has a spinner and an unsaved one a dot. A tab's menu has **Close**, **Close others**, **Close to the right**, **Close saved**, **Close all**, **Pin**, **Keep open**, **Reveal in Files** and the file's menu.
- **The editor**: Julia with colours, completion and checks. A rule marks each `##` line and the cell at the cursor is tinted. The lines a run takes are outlined. After a run a line that assigned shows its value at its end, and **→ figure** shows the figure it drew. Breakpoints are left of the line numbers.
- **The foot**: line, column and cell, and the run keys.

Each script keeps its own undo, cursor and scroll. What you type is saved once you pause. A change made to the file outside Julix comes in as a step that {kbd}`Ctrl Z` takes back.

Another app's file, opened as a preview, shows **Open in** its app above it. Images and files that are not UTF-8 text are not edited. See [Edit a script](../guides/write/edit-a-script.md) and [preview tabs](pb:paperboat/reference/interface#preview-tabs).

## Figure

The figure shown, beside the script. Its head names the figure and its script.

- **Reset view** (JulixPlot): the view the script drew.
- **Save the figure…**: SVG or PNG.
- **Clear figure** ({kbd}`Alt Delete`).
- **The figure**: JulixPlot drawn live; other pictures as images.

The panel appears once there is a figure. Drag its edge to resize; {kbd}`Ctrl Alt F` hides it.

## Board

The Board used last, in place of the script, the Figure panel and the REPL.

- **Head**: the Board's name, or tabs when there are several; **Arrange**; **⋯** (**New board**, **Rename…**, **Save board as…**, **Remove board**).
- **A card**: a variable or a figure, with **×**, a pin and **⋯** (**Split into separate plots**, **Pin this run** or **Unpin**, **Export…**, **Remove**).
- **Empty**: says where the Board's file will be.

{kbd}`Alt B` again goes back. See [Boards](../concepts/boards.md).

## Run controls

The notch at the bottom edge of the script, and in the REPL's strip. At rest it shows **Run**, a run's time while it goes, *starting* or *precompiling* while Julia starts, the last run's time, where a stopped run stopped, or an error's line. A dot and one word say the state: **Idle**, **Running**, **Starting**, **Stopped** or **Edit only**. It opens when you point at it, when a script run starts, or with {kbd}`Ctrl .`:

- **Run** ({kbd}`F5`) and **Run cell** ({kbd}`Ctrl Enter`);
- **Interrupt** and **Restart the Julia session**;
- the status, whose click opens the Launcher's **Runtimes**;
- an error: a click goes to the line.

In a debug run: **Continue** or **Pause**, **Step over**, **Step in**, **Step out**, **Stop debugging**, and the line and function. See [Run a script](../guides/run/run-code.md).

## REPL

The bottom panel: what runs printed, returned, drew and threw, with a line for Julia.

- **The strip**: **REPL** (a click focuses the line; its tooltip counts the runs), the run controls and the expand key.
- **Entries**: `run main.jl`, `run main.jl, cell at line 15`, or the expression after `julia>`. Errors are red with the trace in your files. **→ figure** shows a figure.
- **The line**: {kbd}`Enter` runs, {kbd}`Up` and {kbd}`Down` recall, {kbd}`Tab` completes, {kbd}`Ctrl C` interrupts, {kbd}`F1` opens Julia's docs.

{kbd}`Ctrl J` hides or shows it.

## Workspace

The session, at the right. Three tabs:

- **Variables**: each variable's name, type and value, with **Filter variables**. A row opens to **Open…**, **Copy value** and, for a vector or matrix, a table of values; a series shows a graph. A run's recorded series are listed under it.
- **Debug**: **Start debugging**; while a run waits, **Call stack**, **Locals**, **Watch** and **Breakpoints**.
- **Figures**: each run's figures, newest first, with the script and time; **×** deletes.

Drag a variable or a figure onto a Board. {kbd}`Ctrl Alt B` hides or shows the panel. See [Look at a variable](../guides/see-results/inspect-a-variable.md).

## Search (Ctrl K)

{kbd}`Ctrl K` searches files, variables, figures and commands, in the scopes **All**, **Files**, **Variables**, **Figures**, **Commands** and **Help**. See [Commands](commands.md).

## Settings

{menu}`File > Settings…` ({kbd}`Ctrl ,`): **General**, **Julix**, **Editor**, **Hub** (in a hub) and **Shortcuts**. See [Settings](settings.md).

## Help

Julia's docs, from the running session: type a name to find what the session can reach and read its docstring. It lists Julix's keys too.

## About Julix

{menu}`Help > About Julix`: the versions of Julix, Paperboat and Julia, and the licences of what it includes.

## Julix stopped

Nothing answers at the window's address, or another server does. **Reload** opens Julix again once it runs; in a Paperboat window **Close window** closes it.

## Another folder is open

All Julix windows share one folder or hub. When another window opens another one and this window has unsaved changes, a dialog asks: **Go back to** your folder, **Discard changes**, or **Copy** the text.

## New script

The new script's name; `.jl` is added when you leave it out. With no folder open, the whole path. See [Make a new script](../guides/write/new-script.md).

## New folder

The new folder's name.

## Rename

The new path in the folder: change the name, or the path to move it.

## Move a large folder

A drag of a folder with more than 100 files asks first. **Move** moves it, and undo brings it back.

## Trash

**⋯** in **Files**, **Trash**: what went to the trash, newest first, with where it was, when and which app. **Restore** puts it back, as *name (restored)* when the name is taken. A folder keeps things 30 days; a hub as long as it says. **Delete forever** and **Empty trash** ask first. See [the trash](pb:paperboat/reference/interface#trash).

## Save changes?

Closing a script, folder or hub with unsaved typing asks **Save**, **Don't save** or **Cancel**.

## Changed on disk

The script changed outside Julix while it has unsaved typing. **Load from disk** drops yours; **Keep mine** saves yours over it; **Not now** saves neither and asks again at the next save or run.

## Open a file

{menu}`File > Open file…` in a folder, with Malachite: a file on this computer, or connect to a hub.

## Open from the hub

{menu}`File > Open file…` in a hub: the hub's scripts, with when each changed and its size.

## Save as, in the hub

{menu}`File > Save as…` in a hub: where, and the name (`-v2` is added by default).

## Type a path

In a browser, which has no system dialogs, type the whole path: from `/`, or `~`.

## Switch app

{menu}`View > Switch app…` ({kbd}`Alt A`): the apps running on this folder or hub and its recent files. See [Switch app](pb:paperboat/reference/interface#switch-app).

## Open an example of a package you don't have

What the package adds, and **Install and open**.

## Make a package from these

Each file and what it becomes, **Name**, **Licence**, **Where** and **Install it for me now**. See [Make a package](../guides/share/make-a-package.md).

## Breakpoint condition

**Stop when (Julia)**: Julia code, read each time the line comes; the run stops when it is true.

## Save the figure

The system's dialog, or a typed path in a browser. `.svg` or `.png` chooses the format. See [Save a figure](../guides/share/save-a-figure.md).

## See also

- [Shortcuts](shortcuts.md)
- [Commands](commands.md)
