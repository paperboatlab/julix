---
help: ["julix.page.start#start", "julix.panel.files#files", "julix.panel.script#script", "julix.panel.figure#figure", "julix.panel.board#board", "julix.panel.run-notch#run-controls", "julix.panel.console#repl", "julix.panel.workspace#workspace", "julix.dialog.search#search-ctrl-k", "julix.dialog.settings#settings", "julix.dialog.help#help", "julix.dialog.about#about-julix", "julix.dialog.server-gone#julix-stopped", "julix.dialog.new-script#new-script", "julix.dialog.new-folder#new-folder", "julix.dialog.rename#rename", "julix.dialog.move-folder#move-a-large-folder", "julix.dialog.trash#trash", "julix.dialog.unsaved#save-changes", "julix.dialog.changed-on-disk#changed-on-disk", "julix.dialog.open-file#open-a-file", "julix.dialog.open-from-hub#open-from-the-hub", "julix.dialog.save-to-hub#save-as-in-the-hub", "julix.dialog.typed-path#type-a-path", "julix.dialog.app-switcher#switch-app", "julix.dialog.example-offer#open-an-example-of-a-package-you-don-t-have", "julix.dialog.make-package#make-a-package-from-these", "julix.dialog.breakpoint-condition#breakpoint-condition", "julix.dialog.save-figure#save-the-figure"]
---

# Interface

The window of Julix, part by part, and then its dialogs. {kbd}`F1` in a panel or a dialog opens its section in [a window over your work](#julix-docs).

Much of the window is the same in every Paperboat app. The [Paperboat guide](pb:paperboat/reference/interface) describes those parts in full. Here they are short, with what Julix adds.

![The Julix window with its parts numbered.](../shots/julix-interface-window-light.webp)

*The window after a run.*

At the top is [the bar](#the-bar), with the menus (1), the folder or hub you work in (2), and the buttons **Runtimes** (3), **Notifications** (4), **Board** (5) and **Panels** (6). Below it are [Files](#files) (7), the [script](#script) (8), the [run controls](#run-controls) (9), the [figure](#figure) (10), the [REPL](#repl) (11) and the [Workspace](#workspace) (12).

## F1

What {kbd}`F1` opens depends on where you are:

| You are in | You get |
| --- | --- |
| A panel or a dialog | [Julix's docs](#julix-docs), at its section on this page |
| The script, or the line of the REPL | [Julia's docs](#help): what Julia and your packages say about a name |
| No panel | Julix's docs at the page you left. {kbd}`F1` again closes them |

You are in a panel once you have pressed a button or a row in it, or clicked its figure. A click on a blank spot of a panel doesn't count.

## Julix docs

{kbd}`F1` opens this guide in a window over your work. In a panel or a dialog it opens the section about that part. {kbd}`F1` again closes the window, and so does {kbd}`Esc`. The guide is the one for the Julix you have, and you can read it without a connection.

![A script with the window of the guide over it, which shows the section Script of the page Interface.](../shots/julix-interface-help-light.webp)

*{kbd}`F1` in the **Script** panel opens its section. Move the window by its bar (1), search the guide (2), show its pages (3), and close it (4).*

| Control | What it does |
| --- | --- |
| The bar | Moves the window when you drag it. An edge or a corner of the window sizes it. Julix remembers both. |
| **Search** {kbd}`Ctrl K` | Finds titles, headings and words in this guide |
| **On this page** | The headings of the page, when the window is wide enough |
| **Contents** {kbd}`Ctrl B` | Shows the pages of this guide |
| **×** | Closes the window |

There are more ways to the same window:

- {menu}`Help > Julix docs` opens it at the page you left, the first time at [[getting-started|Getting started]].
- The [search](#search-ctrl-k) of Julix finds the pages of this guide by their titles and headings.
- **Learn more** on a [[reference/messages|message]] opens what the guide says about it.

In the script and on the line of the REPL, {kbd}`F1` opens [Julia's docs](#help) instead. Only this guide comes with Julix, so a link to another one, such as Paperboat's, is plain text in this window. All of them are at [paperboatlab.org](https://paperboatlab.org/). In a [[concepts/shared-hubs|shared hub]], a guest reads the guide of the host's Julix.

## The bar

The strip at the top: the menus, the folder or hub you work in, and what is going on.

| Part | What it does |
| --- | --- |
| **File**, **Edit**, **View**, **Kernel**, **Help** | The menus. [[reference/commands\|Commands]] lists every entry. A grey one says why you can't use it now |
| The sign of the folder | Opens a menu: **Open folder…**, **Open recent**, **Connect to a hub…**, **Reveal in file manager**, **Close folder**. The sign of a hub opens the list of your hubs. In a browser, the menu has no hubs and no file manager, and the sign of a hub shows that hub only. In a [[concepts/shared-hubs\|shared hub]] it has **Open hub page** and **Sign out** |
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

![The Start page with buttons to open a folder or a file and to make a script, and the list of recent places.](../shots/julix-open-a-folder-start-light.webp)

*The Start page: **Open folder…** (1), **Open file…** (2), **New script** (3), and what you had open last (4).*

## Files

The folder as a tree, at the left of the window. {kbd}`Ctrl B` shows and hides it.

| At the top | What it does |
| --- | --- |
| The number | How many files the folder has |
| **New script** ({kbd}`Ctrl N`) | Makes a script beside the open one |
| **New folder** | Makes a folder |
| **⋮** | **Collapse all**, undo and redo of what you did in **Files**, and the [trash](#trash) |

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

A click on a mesh file, `.stl`, `.obj` or `.ply`, shows the part as a 3D figure in the [Figure](#figure) panel. The line that draws it stands in the [REPL](#repl), to copy into a script. Julia does the drawing, so in a folder where it hasn't started yet, Julix asks first: **Start Julia**. As long as the file stays as it is, another click shows the same figure again. A guest who may not run code gets a message instead. See [[guides/see-results/draw-a-figure#draw-a-part-from-a-file|Draw a part from a file]].

A click on a results file, `.pbr`, loads it into the session as a variable, and the [Workspace](#workspace) lists its signals. In a folder where Julia isn't running, Julix offers **Load as a variable** first, and a file that was saved from a Board offers **Open in Board**. Task: [[guides/see-results/look-at-a-results-file|Look at a results file]].

Choose several files with {kbd}`Ctrl` or {kbd}`Shift` and a click, or with {kbd}`Shift Up` and {kbd}`Shift Down`. {kbd}`Esc` lets them go. At the foot stands where the folder is, and for a hub *history kept*.

Drag files or folders from your computer onto a folder here to [[guides/organise/manage-files#add-files-from-your-computer|copy them in]].

In an example nothing can be changed, so most entries are grey. In the window of a [[guides/share/share-a-hub|shared hub]] the menu is shorter: **Download** saves a file on your own computer, and **Open to the side**, **Open in browser**, **Run**, **Reveal in file manager** and **Make a package from these…** are left out. Task: [[guides/organise/manage-files|Manage files]].

![The Files panel with the menu of the script pump.jl.](../shots/julix-manage-files-menu-light.webp)

*Files: **New script** (1), **New folder** (2), the **⋮** menu (3), and the menu of a file (4).*

## Script

The open files in tabs, and below them the text of the one you work on.

| Part | What it shows and does |
| --- | --- |
| A tab in italics | A file you only look at. The next one takes its place, unless you change it, run it or double-click the tab |
| A dot in a tab | Changes that are not in the file yet. Julix saves when you pause |
| A turning ring in a tab | The script runs |
| The menu of a tab | **Close**, **Close others**, **Close to the right**, **Close saved**, **Close all**, **Pin**, **Keep open**, **Reveal in Files**, and the menu of the file |
| Beside the line numbers | A click sets a [[guides/run/debug-a-script\|breakpoint]], and a right click gives it a condition. A guest who may not run code has no breakpoints |
| A red dot beside a line number | A mistake that Julia sees before you run, such as a bracket that is never closed. Point at it to read what is wrong |
| A line across the text | The start of a [[guides/write/split-into-cells\|cell]]. The cell with the cursor is tinted |
| Behind a line, after a run | The value that the line gave its variable, or **→ figure**, which shows the figure that the line drew |
| The foot | The line, the column and the cell of the cursor, and the keys that run |

Up to twelve tabs stay open. Every script keeps its own undo, its cursor and its place.

A file of another app shows **Open in** above it, and a web page **Open in browser**, except in a shared hub. An image, or a file that isn't UTF-8 text, can't be edited here. Tasks: [[guides/write/edit-a-script|Edit a script]], [[guides/run/run-code|Run a script, a cell or a line]].

### The line of missing packages

When a script names packages with `using` or `import` that this computer doesn't have, a line above the tabs says so, for example *fill.jl needs 1 package. It can't run without it.* Below it, each package has a row with a button.

| Part | What it does |
| --- | --- |
| **Install** and the package's name | Installs it for every folder, and the row says how far it is. A guest of a shared hub has no button, and the row says that the host has to install it |
| **Install all** | Installs all of them, one after the other. The button is there from two packages on |
| **×** | Hides the line until the script opens again |

Julix looks when the script opens, when you leave a `using` or `import` line that you changed, and when a run starts, and it leaves a line that you are still writing alone. When it couldn't ask about a name, it looks again by itself: after half a minute, after 2 minutes and then every 10. A script that calls `Pkg.activate` gets no line. In a low window the rows of the packages give way, so that three lines of the script stay in view. [[guides/run/use-a-package#install-what-a-script-names|Use a Julia package]] has the rest.

![A script with three cells, the second one tinted.](../shots/julix-split-into-cells-rules-light.webp)

*A script with three cells. A line (1) starts each of them, the tint (2) shows the one with the cursor, and the foot (3) says where the cursor is.*

## Figure

The figure that the script drew last, beside the script. The panel comes with the first figure of a folder. After that, {kbd}`Ctrl Alt F` hides and shows it.

| Button | What it does |
| --- | --- |
| **Reset view** | Goes back to the view that the script drew. For figures of JulixPlot |
| **Save the figure…** | [Saves](#save-the-figure) it as SVG or PNG |
| **Clear figure** ({kbd}`Alt Delete`) | Deletes the figure. Cards that show it on a Board stay |

A plot of JulixPlot has a bar of tools below. When the script gave it a legend with `axislegend`, a button for each of its lines stands above it, which hides the line or shows it. A [[guides/see-results/look-at-a-figure#hide-lines-and-pick-a-tool|low plot]] keeps its legend inside instead. The tools are:

| Below the plot | What it does |
| --- | --- |
| **Move** | A drag moves the plot, and the wheel zooms |
| **Zoom** ({kbd}`Z`) | A drag draws a box to zoom into |
| **Fit** ({kbd}`A`) | Shows the whole plot again |
| **Measure** ({kbd}`C`) | Two lines, A and B, with the differences between them |
| **More** | Shows or hides the grid |

A plot with three axes has **Persp**, **Iso**, **Fit** and **More** below it. There a drag turns the view and a drag with the right button moves it, and after a click in the plot the arrow keys turn it and {kbd}`+` and {kbd}`-` zoom. A figure of another package is a picture. Task: [[guides/see-results/look-at-a-figure|Look at a figure]].

![The Figure panel with a button for each line above the plot, two upright lines that measure between two points, and a bar of tools below.](../shots/julix-look-at-a-figure-cursors-light.webp)

*The Figure panel: the figure's number and its script (1), **Reset view** (2), **Save the figure…** (3), **Clear figure** (4), **Measure** (5), the values at two points (6), and the buttons of the lines (7).*

## Board

A page of cards with figures and values. It fills the window: **Files** and the **Workspace** fold to the edges, and the run controls stay, so {kbd}`F5` runs your script from here too. {kbd}`Alt B` opens the Board you used last, and goes back to the script.

| Part | What it does |
| --- | --- |
| The name, or tabs | Shows which Board it is. With several Boards each has a tab |
| **Arrange**, **Done** | Lets you move the cards and change their size, and ends it. Until then **Reset layout** puts them back in order |
| **⋮** of the Board | **New board**, **Rename…**, **Save board as…**, **Remove board** |
| The pin of a card | Keeps this run, while the other cards follow the next one |
| **⋮** of a card | **Split into separate plots**, **Pin this run** or **Unpin**, **Export…**, **Remove** |
| **×** of a card | Takes the card off. {kbd}`Ctrl Z` brings it back |

**Save board as…** and **Export…** write a results file. In the browser of a [[concepts/shared-hubs|shared hub]] they ask for a name and put the file into the hub.

Tasks: [[guides/see-results/build-a-board|Build a Board of results]], [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]].

![A Board with a figure, two numbers and a table of values.](../shots/julix-build-a-board-cards-light.webp)

*A Board with the cards of a figure (2), a number (3) and a vector (4). Above them are the button **Board** (1), which goes back to the script, **Arrange** (5) and the **⋮** menu (6).*

## Run controls

The small bar at the foot of the REPL. It runs and stops your code and says what Julia is doing. {kbd}`Ctrl .` opens and closes it. It also opens when you point at it and when a run begins.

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

![The run controls at the foot of the REPL, which shows what the script printed.](../shots/julix-run-controls-light.webp)

*The run controls, open: **Run** (1), **Run cell** (2), **Restart the Julia session** (3), and what Julia is doing (4).*

## REPL

What your runs printed, returned and drew, and a line where you type Julia. {kbd}`Ctrl J` hides and shows it.

| Part | What it shows and does |
| --- | --- |
| `run tank.jl` | The output of a run. A run of one cell also names the line the cell starts at |
| `julia>` and your line | What you typed, and its answer |
| **→ figure** and a number | Shows this figure in the **Figure** panel |
| Red text | An error, and the lines of your files that led to it |
| The line at the bottom | Takes an expression, and {kbd}`Enter` runs it. {kbd}`Up` and {kbd}`Down` bring back earlier ones, {kbd}`Tab` completes a name |

Scrolled up, the REPL stays where you are while a script prints, and **More below ↓** takes you to the new lines. {kbd}`Ctrl C` interrupts what runs, as long as no text is selected. Task: [[guides/run/use-the-repl|Try an expression in the REPL]].

![The REPL with the output of a run and two expressions with their answers.](../shots/julix-use-the-repl-entry-light.webp)

*The REPL: the output of a run (1), an expression with its answer (2), and the line where you type (3).*

## Workspace

What the session holds, at the right of the window. {kbd}`Ctrl Alt B` hides and shows it.

![The Workspace on each of its three tabs.](../shots/julix-interface-workspace-light.webp)

*The three tabs of the Workspace: the variables of the session (1), the debugger (2), and the figures of every run (3).*

### Variables

Every variable with its name, its type and its value. **Filter variables** finds one by its name.

A click on a row opens it in place: a vector or a matrix shows a table, and a time series its curve. **Open…** or a double click opens the editor, and **Copy value** copies the value. What a run of a flow recorded is listed below the run. You can drag the row of a variable to a Board.

A variable that holds a [[guides/see-results/look-at-a-results-file|results file]] of the folder has a row for each signal below it, with the number of its samples, its unit and a small curve. A click on a signal opens its plot, which saves as a picture or as numbers. **Filter variables** finds a signal too, and at most 50 of a file are listed.

Tasks: [[guides/see-results/inspect-a-variable|Look at and change a variable]], [[guides/see-results/inspect-a-time-series|Look at and edit a time series]], [[guides/see-results/look-at-a-results-file|Look at a results file]].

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

The figures of every run, the newest first, each as a small picture below its script and its time. A click shows a figure, {kbd}`Del` deletes it, and **×** beside a run deletes all of its figures. Task: [[guides/organise/delete-figures|Delete or clear figures]].

## Search (Ctrl K)

{kbd}`Ctrl K` opens one search for commands, files, variables, figures, settings, examples and the pages of this guide. It also finds the other Paperboat apps, their examples, and packages that you don't have. You type what you want to do, in your own words: *terminal* finds **REPL**, and *clf* finds **Clear figure**.

| Part | What it does |
| --- | --- |
| **For** a file | First of all, what you can do with the files you chose in **Files** |
| **Lately** | The commands you used last, as long as you haven't typed anything |
| **First steps** | What most people need first: run the script, make one, open a folder |
| The headings | What kind of thing the rows below are. {kbd}`Tab` shows only those under the heading of the chosen row, and all of them when you press it again |
| **Apps** | Another Paperboat app, which {kbd}`Enter` opens on your folder. Its examples stand among the commands, with its name |
| **Settings** | One setting, found by its name or by another word, such as *font size*. {kbd}`Enter` opens the Settings at its page |
| **Guide** | A page of this guide, which opens in [its window](#julix-docs) |
| **Not installed** | Something that a package you don't have brings. {kbd}`Enter` says which package, and asks before it installs it |
| A grey row | A command that can't be used now, with the reason, and the step that is missing |
| The foot | What {kbd}`Enter` does with the row |

[The search of every app](pb:paperboat/reference/interface#search) has more. All commands: [[reference/commands|Commands]].

## Settings

{menu}`File > Settings…` ({kbd}`Ctrl ,`) has the pages **General**, **Julix**, **Editor** and **Shortcuts**, and in a hub also **Hub**. A change takes effect at once. All settings: [[reference/settings|Settings]].

## Help

What Julia says about its names. Choose {menu}`Help > Julia's docs`, or press {kbd}`F1` in the script or on the line of the REPL; for Julix itself there are [Julix's docs](#julix-docs). Type a name into **Search help**, such as `sin`. The list has the names of Julia, of every package that your session has loaded, and of the functions and types that your scripts have defined in it. Beside it you read the text of the one you choose. The keyboard shortcuts of Julix are in the list too.

## About Julix

{menu}`Help > About Julix` shows the versions of Julix, Paperboat and Julia. **Copy version info** copies them for a report, and **Check for updates** opens the list of releases. Below are the programs and libraries that Julix is built on, each with its licence. A guest of a [[concepts/shared-hubs|shared hub]] sees neither Paperboat's version nor **Check for updates**.

## Julix stopped

The program behind the window doesn't answer any more, so the window can't go on. Start Julix again, for example from the Launcher, and press **Reload**. In a Paperboat window you can also press **Close window**.

A guest of a [[concepts/shared-hubs|shared hub]] whose sign-in ended, or whom the host took out, reads another window over the script, **Access ended** or **Taken out of this hub**: see [[guides/share/share-a-hub#when-your-access-ends|When your access ends]].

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

What you deleted in **Files**, the newest first, with the folder it was in and the time. It opens from **⋮** in **Files**.

| Button | What it does |
| --- | --- |
| **Restore** | Puts it back. When the name is taken by now, it becomes *name (restored)* |
| **×**, **Delete forever** | Deletes this one, after a question |
| **Empty trash…** | Deletes all of them, after a question |

A folder keeps what you delete for 30 days, and a hub as long as its settings say. Task: [Get back what you deleted](pb:paperboat/guides/organise/trash).

## Save changes?

Asks when you close a script, a folder or a hub before the last changes are in the file. **Save** writes them, **Don't save** drops them, and **Cancel** closes nothing.

Closing the whole window asks too. If you close Julix's window before your work is saved, it asks *Save changes to swingup.jl?*, with **Save**, **Don't save** and **Cancel**. For more than one file the title gives their number, and their names stand below it. If a run is going too, and no other window is on the folder, one question covers both. When a file can't be written, the window stays open and the question says why. When Julix runs in a tab of a browser, the browser shows a warning of its own, which names no file.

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

{menu}`View > Switch app…` ({kbd}`Alt A`) lists the other apps that run on this folder or hub, and the files that were open in it last. The app that you switch away from stays for the minutes set in Paperboat, and as long as a run goes in it. Task: [Switch to another app](pb:paperboat/guides/organise/switch-app).

## Open an example of a package you don't have

Some rows in the search belong to packages that aren't installed. This dialog says which package it is and what it adds. For an example, **Install and open** installs the package and opens the example; for anything else, **Install** installs it. For an example that needs a newer version of Julix, the button is [[guides/organise/open-an-example#find-more-examples|**Update and open**]]. Task: [[guides/organise/open-an-example|Open an example]].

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
