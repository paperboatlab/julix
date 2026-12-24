---
help: ["julix.page.start#start", "julix.panel.files#files", "julix.panel.script#script", "julix.panel.figure#figure", "julix.panel.board#board", "julix.panel.run-notch#run-controls", "julix.panel.console#repl", "julix.panel.workspace#workspace", "julix.dialog.search#search-ctrl-k", "julix.dialog.settings#settings", "julix.dialog.help#help", "julix.dialog.about#about-julix", "julix.dialog.server-gone#julix-stopped", "julix.dialog.new-script#new-script", "julix.dialog.new-folder#new-folder", "julix.dialog.rename#rename", "julix.dialog.move-folder#move-a-large-folder", "julix.dialog.trash#trash", "julix.dialog.unsaved#save-changes", "julix.dialog.changed-on-disk#changed-on-disk", "julix.dialog.open-file#open-a-file", "julix.dialog.open-from-hub#open-from-the-hub", "julix.dialog.save-to-hub#save-as-in-the-hub", "julix.dialog.typed-path#type-a-path", "julix.dialog.app-switcher#switch-app", "julix.dialog.example-offer#open-an-example-of-a-package-you-don-t-have", "julix.dialog.make-package#make-a-package-from-these", "julix.dialog.breakpoint-condition#breakpoint-condition", "julix.dialog.save-figure#save-the-figure"]
---

# Interface

The window of Julix, part by part, and then its dialogs. {kbd}`F1` opens the section for the panel or the dialog you are in.

Much of the window is the same in every Paperboat app. The [Paperboat guide](pb:paperboat/reference/interface) describes those parts in full. Here they are short, with what Julix adds.

> [!note] Picture: julix-interface-window
> **Shows:** the whole window with every panel open, in a hub.
> **State:** the example hub **Furuta Lab** open; a folder `tank` in it with `tank.jl` from the page *Getting started with Julix*, run with F5; the run controls open; a Board exists.
> **Labels:** 1 the menus, 2 the name of the folder or hub, 3 the Runtimes button, 4 the notifications, 5 the Board button, 6 the Panels button, 7 Files, 8 the script, 9 the run controls, 10 the Figure panel, 11 the REPL, 12 the Workspace.
> **Crop:** the whole window.
> **Alt:** The Julix window with its parts numbered.
> **Caption:** The parts of the window. The sections below describe each of them.

## F1

What {kbd}`F1` opens depends on where you are:

| You are in | You get |
| --- | --- |
| A panel or a dialog | Its section on this page |
| The script, or the line of the REPL | [Help](#help): what Julia and your packages say about a name |

A notification has **Learn more**, which opens its entry in [[reference/messages|Messages]].

## The bar

The strip at the top: the menus, the folder or hub you work in, and what is going on.

| Part | What it does |
| --- | --- |
| **File**, **Edit**, **View**, **Kernel**, **Help** | The menus. [[reference/commands\|Commands]] lists every entry. A grey one says why you can't use it now |
| The sign of the folder | Opens a menu: **Open folder…**, **Open recent**, **Connect to a hub…**, **Reveal in file manager**, **Close folder**. The sign of a hub opens the list of your hubs. In a browser, the menu has no hubs and no file manager, and the sign of a hub shows that hub only |
| The name of the folder | Shows **Files**, as {kbd}`Ctrl Shift E` does |
| **Runtimes** | The Julia of this folder: its version, what it is doing, and how much memory it uses. A button restarts it |
| **Notifications** | What happened, the newest first. A red dot means that something failed |
| **Board** | Shows the [Board](#board) in place of the script, and goes back ({kbd}`Alt B`) |
| **Panels** | Shows and hides the panels |

In a [[concepts/shared-hubs|shared hub]] a disc stands for each of the others who are in it, with a dashed edge for one who is gone. A click on the discs lists them all with the file that each has open, and says since when somebody is disconnected. In a narrow window the menus fold into one button.

More: [the bar in every app](pb:paperboat/reference/interface#the-bar).

## Start

What you see while no folder is open. At the left you begin something; at the right are the folders, hubs and scripts that you had open last.

| Button | What you get |
| --- | --- |
| **Open folder…** ({kbd}`Ctrl Shift O`) | A folder with everything in it |
| **Open file…** ({kbd}`Ctrl O`) | A script, together with the hub or the folder it lies in |
| **New script** ({kbd}`Ctrl N`) | An empty script. You say where to keep it |
| **Connect to a hub…** | One of your hubs. The button is there when you have a hub, and not in a browser |

You can also drop a folder or a script on the page. Task: [[guides/organise/open-a-folder|Open a folder or a hub]].

> [!note] Picture: julix-open-a-folder-start
> **Shows:** the same picture as on the page *Open a folder or a hub*; use the same files.
> **Alt:** The Start page with buttons to open a folder or a file and to make a script, and the list of recent places.
> **Caption:** The Start page.

## Files

The folder as a tree, at the left of the window. {kbd}`Ctrl B` shows and hides it.

| At the top | What it does |
| --- | --- |
| The number | How many files the folder has |
| **New script** ({kbd}`Ctrl N`) | Makes a script beside the open one |
| **New folder** | Makes a folder |
| **⋯** | **Collapse all**, undo and redo of what you did in **Files**, and the [trash](#trash) |

A click on a script shows it in the preview tab, and a double click keeps the tab. A right click opens a menu:

| Entry | What it does |
| --- | --- |
| **Open** ({kbd}`Enter`) | Shows the file |
| **Open to the side** | Opens it in a tab of its own beside the current one |
| **Open in** an app | For a flow, a note or another app's file |
| **Open in browser** | For a web page |
| **Run** ({kbd}`F5`) | Runs the script |
| **New script here**, **New folder here** | For a folder |
| **Rename…** ({kbd}`F2`) | Changes the name, or moves the file |
| **Duplicate** | Makes a copy beside it |
| **Copy path** | The path inside the folder, for a script |
| **Reveal in file manager** | Shows the file outside Julix |
| **Make a package from these…** | [[guides/share/make-a-package\|Makes a package]] from the files you chose |
| **Move to trash** ({kbd}`Del`) | Takes the file away. Undo brings it back |

Choose several files with {kbd}`Ctrl` or {kbd}`Shift` and a click, or with {kbd}`Shift Up` and {kbd}`Shift Down`. {kbd}`Esc` lets them go. At the foot stands where the folder is, and for a hub *history kept*.

In an example nothing can be changed, so most entries are grey. A guest of a [[guides/share/share-a-hub|shared hub]] has a shorter menu: **Download** saves a file on their own computer, and **Open to the side**, **Open in browser**, **Run**, **Reveal in file manager** and **Make a package from these…** are left out. Task: [[guides/organise/manage-files|Manage files]].

> [!note] Picture: julix-manage-files-menu
> **Shows:** the same picture as on the page *Manage files*; use the same files.
> **Alt:** The Files panel with the menu of the script pump.jl.
> **Caption:** Files with the menu of a file.

## Script

The open files in tabs, and below them the text of the one you work on.

| Part | What it shows and does |
| --- | --- |
| A tab in italics | A file you only look at. The next one takes its place, unless you change it, run it or double-click the tab |
| A dot in a tab | Changes that are not in the file yet. Julix saves when you pause |
| A turning ring in a tab | The script runs |
| The menu of a tab | **Close**, **Close others**, **Close to the right**, **Close saved**, **Close all**, **Pin**, **Keep open**, **Reveal in Files**, and the menu of the file |
| Beside the line numbers | A click sets a [[guides/run/debug-a-script\|breakpoint]], and a right click gives it a condition |
| A line across the text | The start of a [[guides/write/split-into-cells\|cell]]. The cell with the cursor is tinted |
| Behind a line, after a run | The value that the line gave its variable, or **→ figure**, which shows the last figure of the run |
| The foot | The line, the column and the cell of the cursor, and the keys that run |

Up to twelve tabs stay open. Every script keeps its own undo, its cursor and its place.

A file of another app shows **Open in** above it, and a web page **Open in browser**, except for a guest of a shared hub. An image, or a file that isn't UTF-8 text, can't be edited here. Tasks: [[guides/write/edit-a-script|Edit a script]], [[guides/run/run-code|Run a script, a cell or a line]].

> [!note] Picture: julix-split-into-cells-rules
> **Shows:** the same picture as on the page *Split a script into cells*; use the same files.
> **Alt:** A script with three cells, the second one tinted.
> **Caption:** A script with three cells.

## Figure

The figure that the script drew last, beside the script. The panel comes with the first figure of a folder. After that, {kbd}`Ctrl Alt F` hides and shows it.

| Button | What it does |
| --- | --- |
| **Reset view** | Goes back to the view that the script drew. For figures of JulixPlot |
| **Save the figure…** | [Saves](#save-the-figure) it as SVG or PNG |
| **Clear figure** ({kbd}`Alt Delete`) | Deletes the figure. Cards that show it on a Board stay |

A figure of JulixPlot has tools inside: you zoom, measure between two points, and turn a plot with three axes. A figure of another package is a picture. Task: [[guides/see-results/look-at-a-figure|Look at a figure]].

> [!note] Picture: julix-look-at-a-figure-cursors
> **Shows:** the same picture as on the page *Look at a figure*; use the same files.
> **Alt:** The Figure panel with a plot, its tools and two upright lines that measure between two points.
> **Caption:** The Figure panel.

## Board

A page of cards with figures and values. It fills the window: **Files** and the **Workspace** fold to the edges, and the run controls stay, so {kbd}`F5` runs your script from here too. {kbd}`Alt B` opens the Board you used last, and goes back to the script.

| Part | What it does |
| --- | --- |
| The name, or tabs | Shows which Board it is. With several Boards each has a tab |
| **Arrange**, **Done** | Lets you move the cards and change their size, and ends it. Until then **Reset layout** puts them back in order |
| **⋯** of the Board | **New board**, **Rename…**, **Save board as…**, **Remove board** |
| The pin of a card | Keeps this run, while the other cards follow the next one |
| **⋯** of a card | **Split into separate plots**, **Pin this run** or **Unpin**, **Export…**, **Remove** |
| **×** of a card | Takes the card off. {kbd}`Ctrl Z` brings it back |

Tasks: [[guides/see-results/build-a-board|Build a Board of results]], [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]].

> [!note] Picture: julix-build-a-board-cards
> **Shows:** the same picture as on the page *Build a Board of results*; use the same files.
> **Alt:** A Board with a figure, two numbers and a table of values.
> **Caption:** A Board.

## Run controls

The small bar in the strip below the REPL. It runs and stops your code and says what Julia is doing. {kbd}`Ctrl .` opens and closes it. It also opens when you point at it and when a run begins.

While it is closed, it shows how the last run went:

| It shows | Meaning |
| --- | --- |
| **Run** | Nothing has run yet |
| A tick and a time | The run was good, and took this long |
| A red sign and a line | The run failed at this line |
| A square and a time | The run was stopped |
| *starting*, *precompiling* | Julia is on its way. Runs wait for it |

Open, it has these parts:

| Part | What it does |
| --- | --- |
| **Run** ({kbd}`F5`) | Runs the open script |
| **Run cell** ({kbd}`Ctrl Enter`) | Runs the cell with the cursor |
| **Interrupt** | Stops the run |
| **Restart the Julia session** | Starts Julia again, without any variables |
| **Idle**, **Running**, **Starting**, **Stopped** | What Julia is doing. A click opens **Runtimes** in the Launcher. A guest who may not run code sees **Edit only** |
| An error in red | A click goes to its line |

In a [[guides/run/debug-a-script|debug run]] there are **Continue** ({kbd}`F5`) or **Pause** ({kbd}`F6`), **Step over** ({kbd}`F10`), **Step in** ({kbd}`F11`), **Step out** ({kbd}`Shift F11`), **Stop debugging** ({kbd}`Shift F5`), and the line where the run waits.

Tasks: [[guides/run/run-code|Run a script, a cell or a line]], [[guides/run/stop-or-restart|Stop a run or restart Julia]].

> [!note] Picture: julix-run-controls
> **Shows:** the same picture as on the page *Run scripts*; use the same files.
> **Alt:** The run controls below the REPL, which shows what the script printed.
> **Caption:** The run controls, open.

## REPL

What your runs printed, returned and drew, and a line where you type Julia. {kbd}`Ctrl J` hides and shows it.

| Part | What it shows and does |
| --- | --- |
| `run tank.jl` | The output of a run. A run of one cell also names the line the cell starts at |
| `julia>` and your line | What you typed, and its answer |
| **→ figure** and a number | Shows this figure in the **Figure** panel |
| Red text | An error, and the lines of your files that led to it |
| The line at the bottom | Takes an expression, and {kbd}`Enter` runs it. {kbd}`Up` and {kbd}`Down` bring back earlier ones, {kbd}`Tab` completes a name |

{kbd}`Ctrl C` interrupts what runs, as long as no text is selected. Task: [[guides/run/use-the-repl|Try an expression in the REPL]].

> [!note] Picture: julix-use-the-repl-entry
> **Shows:** the same picture as on the page *Try an expression in the REPL*; use the same files.
> **Alt:** The REPL with the output of a run and two expressions with their answers.
> **Caption:** The REPL.

## Workspace

What the session holds, at the right of the window. {kbd}`Ctrl Alt B` hides and shows it.

> [!note] Picture: julix-interface-workspace
> **Shows:** the three tabs of the Workspace side by side: Variables, Debug, Figures.
> **State:** Variables and Figures: `tank.jl` from the page *Getting started with Julix*, run twice. Debug: the script `mean_level.jl` of the page *Debug a script*, waiting at its breakpoint. Three pictures of the same panel, put side by side with a small gap.
> **Labels:** 1 Variables, 2 Debug, 3 Figures.
> **Crop:** the Workspace panel, three times.
> **Alt:** The Workspace on each of its three tabs.
> **Caption:** The three tabs of the Workspace: the variables of the session (1), the debugger (2), and the figures of every run (3).

### Variables

Every variable with its name, its type and its value. **Filter variables** finds one by its name.

A click on a row opens it in place: a vector or a matrix shows a table, and a time series its curve. **Open…** or a double click opens the editor, and **Copy value** copies the value. What a run of a flow recorded is listed below the run. You can drag a row to a Board.

Tasks: [[guides/see-results/inspect-a-variable|Look at and change a variable]], [[guides/see-results/inspect-a-time-series|Look at and edit a time series]].

### Debug

| Part | What it shows and does |
| --- | --- |
| **Start debugging** ({kbd}`Ctrl F5`) | Runs the open script and stops at each breakpoint |
| **Call stack** | Where the run waits, and which functions called each other to get there |
| **Locals** | The variables of the function you chose in the call stack |
| **Watch** | Expressions that are computed at every stop. Type one into **Add an expression** |
| **Breakpoints** | All of them, each with a box that turns it off, a field for a condition, and a **×** |

Task: [[guides/run/debug-a-script|Debug a script]].

### Figures

The figures of every run, the newest first, each with its script and its time. A click shows a figure, {kbd}`Del` deletes it, and **×** beside a run deletes all of its figures. Task: [[guides/organise/delete-figures|Delete or clear figures]].

## Search (Ctrl K)

{kbd}`Ctrl K` opens one search for commands, files, variables, figures, examples and Help. You type what you want to do, in your own words: *terminal* finds **REPL**, and *clf* finds **Clear figure**.

| Part | What it does |
| --- | --- |
| **For** a file | First of all, what you can do with the files you chose in **Files** |
| **Lately** | The commands you used last, as long as you haven't typed anything |
| **First steps** | What most people need first: run the script, make one, open a folder |
| The headings | What kind of thing the rows below are. {kbd}`Tab` shows only those under the heading of the chosen row, and all of them when you press it again |
| A grey row | A command that can't be used now, with the reason, and the step that is missing |
| The foot | What {kbd}`Enter` does with the row |

[The search of every app](pb:paperboat/reference/interface#search) has more. All commands: [[reference/commands|Commands]].

## Settings

{menu}`File > Settings…` ({kbd}`Ctrl ,`) has the pages **General**, **Julix**, **Editor** and **Shortcuts**, and in a hub also **Hub**. A change takes effect at once. All settings: [[reference/settings|Settings]].

## Help

{menu}`Help > Julia's docs`, or {kbd}`F1` in the script. Type a name into **Search help**, such as `sin`. The list has the names of Julia and of every package that your session has loaded, and beside it you read the text of the one you choose. The keyboard shortcuts of Julix are in the list too.

## About Julix

{menu}`Help > About Julix` shows the versions of Julix, Paperboat and Julia. **Copy version info** copies them for a report, and **Check for updates** opens the list of releases. Below are the programs and libraries that Julix is built on, each with its licence.

## Julix stopped

The program behind the window doesn't answer any more, so the window can't go on. Start Julix again, for example from the Launcher, and press **Reload**. In a Paperboat window you can also press **Close window**.

## Another folder is open

Two windows or browser tabs with the same address show the same folder or hub. When you open another one in the second while this one has changes that aren't saved, it asks what to do with them.

| Button | What it does |
| --- | --- |
| **Go back to** the folder | Opens this window's folder again and saves the changes |
| **Discard changes** | Drops them, and shows the folder that is open now |
| **Copy** | Copies the text. The button comes when going back didn't work |

## New script

Asks for a name. `.jl` is added when you leave it out. While no folder is open, you choose the place too. Task: [[guides/write/new-script|Make a new script]].

## New folder

Asks for the name of the folder and makes it.

## Rename

Asks for the new path inside the folder. Change the last part to rename the file, or the part before it to move it. Task: [[guides/organise/manage-files|Manage files]].

## Move a large folder

Asks before a folder with more than 100 files moves, because a folder is easily dragged by mistake. **Move** moves it, and {kbd}`Ctrl Z` in **Files** brings it back.

## Trash

What you deleted in **Files**, the newest first, with the folder it was in and the time. It opens from **⋯** in **Files**.

| Button | What it does |
| --- | --- |
| **Restore** | Puts it back. When the name is taken by now, it becomes *name (restored)* |
| **×**, **Delete forever** | Deletes this one, after a question |
| **Empty trash…** | Deletes all of them, after a question |

A folder keeps what you delete for 30 days, and a hub as long as its settings say. Task: [Get back what you deleted](pb:paperboat/guides/organise/trash).

## Save changes?

Asks when you close a script, a folder or a hub before the last changes are in the file. **Save** writes them, **Don't save** drops them, and **Cancel** closes nothing.

## Changed on disk

Another program changed the script while you were typing in it.

| Button | What it does |
| --- | --- |
| **Load from disk** | Takes the text of the file. What you typed is lost |
| **Keep mine** | Writes your text over the file |
| **Not now** | Changes neither. Julix asks again when you save or run |

When you haven't typed anything, Julix loads the new text without a question. {kbd}`Ctrl Z` takes it back.

## Open a file

Asks where the script is when you press {kbd}`Ctrl O` outside a hub: **Open a local file…** or **Connect to a hub…** When you have no hub, the file dialog of your system opens at once. In a browser you type the path of the file.

## Open from the hub

What {kbd}`Ctrl O` opens in a hub: its scripts, with the date and the size of the one you choose. {kbd}`Enter` opens it.

## Save as, in the hub

What {kbd}`Ctrl Shift S` opens in a hub. Choose a folder and type a name. Julix suggests the old name with `-v2` at its end.

## Type a path

In a browser, Julix can't open the file dialog of your system, so you type where the file or folder is. The path begins with `/` or `~`.

## Switch app

{menu}`View > Switch app…` ({kbd}`Alt A`) lists the other apps that run on this folder or hub, and the files that were open in it last. Task: [Switch to another app](pb:paperboat/guides/organise/switch-app).

## Open an example of a package you don't have

Some examples in the search belong to packages that aren't installed. This dialog says what the package adds. **Install and open** installs it and opens the example. Task: [[guides/organise/open-an-example|Open an example]].

## Make a package from these

Makes a package that other people can install from the files you chose in **Files**.

| Part | What it takes |
| --- | --- |
| **Name** | The name of the package. Its version begins at 0.1.0 |
| **Files** | What goes into it. Take away the tick of a file to leave it out, or press **Add files…** for more |
| **It becomes** | What each file is in the package, and the packages it needs |
| **Licence** | The licence of your code |
| **Where** | The folder `packages` of the hub, or a folder that you choose |
| **Install it for me now** | Installs the package on this computer as well |

Task: [[guides/share/make-a-package|Make a package]].

## Breakpoint condition

The condition of a breakpoint, as Julia code, such as `i > 40`. The run stops at the line only when it is true. Task: [[guides/run/debug-a-script|Debug a script]].

## Save the figure

The file dialog of your system, or in a browser a path to type. The ending `.svg` or `.png` chooses the format. Task: [[guides/share/save-a-figure|Save a figure]].

## See also

- **Topics:** [[guides/organise/arrange-the-window|Arrange the window]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/commands|Commands]], [[reference/settings|Settings]]
