Workbench
=========

The window: **Files** at the left, the script and its **Figure** in the middle, **Workspace** (the
session's variables) at the right and the **Console** below. Each panel hides from the **View** menu or its
key: Files :kbd:`Ctrl B`, Figure :kbd:`Ctrl Alt F`, Console :kbd:`Ctrl J`, Workspace :kbd:`Ctrl Alt B`.

**Focus mode.** From 0.2.0, :kbd:`Ctrl Shift F` (:kbd:`Cmd Shift F` on a Mac), or **View › Focus mode**,
collapses Files, Figure, Console and Workspace, and the script takes the window. The same key opens them
again as they were, sizes included; opening each one by hand ends it too. The key works in the script as
well, in Standard, Vim and Helix keys, and :kbd:`Escape` doesn't leave it.

**A narrow window.** From 0.3.0, the script keeps at least 320 px: in a window too narrow for every open
panel beside it, the panels fold to their slim bars, the Figure kept longest, then Files, then the Workspace
(a panel opened again counts as the last opened, and is kept first). A folded panel opened again (its slim
bar, its key or **View**) takes its place if it fits, folding the others, and otherwise lies over the script
without squeezing it; a click in the script or :kbd:`Escape` folds it again. Widen the window and the panels
come back as you left them.

Files
-----

.. note:: Not written yet: the tree, new and rename.

**Undo in Files.** A rename or move (:kbd:`F2`, or dragging a row), a new script or folder, Duplicate and
**Move to trash** (:kbd:`Del` in the tree) are steps you can take back. Each says what it did in a note at
the bottom right, with **Undo**; :kbd:`Ctrl Z` in the tree undoes the last one and :kbd:`Ctrl Shift Z`
does it again. The tree's **⋯** menu names them ("Undo rename of fit.jl"), and so does **Edit › Undo**
while the tree has the focus; in the editor, Edit › Undo is the script's own ("Undo typing"). A script
open in a tab follows its rename, and what you typed in it is saved first. The last 50 steps are kept, for
as long as the window is open.

Move to trash doesn't ask: it can come back. A drag of a folder that holds over 100 files still asks
first. Undoing a new script or folder, or a Duplicate, puts it in the trash. Before an undo or redo runs,
the disk is checked. When something else took the old name, or the file is gone, it says why ("d.jl is
there now · nothing changed") and changes nothing; a file changed since still goes to the trash, and the
note says so.

**The trash.** **⋯ › Trash (n)…** lists what went to the trash, newest first, with where it was, when and
which app: Restore puts it back (beside a newcomer that took its name, as "name (restored)"); Delete
forever and Empty trash ask first. In a folder the trash is ``.julix/trash/``, kept 30 days; in a hub it
is the hub's own, ``.malachite/trash/``, shared with Malachite and kept as long as the hub says (``keep``
in ``hub.toml``). What is older goes when the folder opens. An example opened in place has none.

**Choosing several files.** :kbd:`Ctrl` click (:kbd:`Cmd` on a Mac) adds a file or takes it away, and
:kbd:`Shift` click takes every row from the last one pressed; :kbd:`Shift Up` and :kbd:`Shift Down` do the
same from the keyboard, :kbd:`Ctrl Space` chooses the row with the focus, :kbd:`Ctrl A` every row, and
:kbd:`Escape` lets them go. A plain click opens a script as before and chooses nothing more.

**Make a package from these…** turns your scripts into a Julia package that anyone with Paperboat can
``using``. Choose the ``.jl`` files in Files, open the menu on one of them (a right click) and choose
**Make a package from these…**; it says how many files. The command search (:kbd:`Ctrl K`) has it too, but
no menu in the bar; while no file is chosen it is greyed and says *choose files in Files first: Shift or Ctrl
click*. Folders are left out: choose the files in them. The Make a package dialog shows:

- each file and what takes it (``.jl`` files: *Julia package*). A file nothing takes is greyed ("nothing
  takes .csv"); **Add files…** lists the folder's other files that something takes, ``.pss`` subsystems
  among them;
- **It becomes**: the Julia package, named after yours with each part capitalised (``my-tools`` is
  ``MyTools``, ``mytools`` is ``Mytools``). It includes your files in their names' order and exports their
  top-level functions;
- **Name**, at 0.1.0, a-z, 0-9 and ``-``; a name it can't take says why. A moment after your last key,
  Julix asks ``paperboat package make --dry-run`` what the files become, and only the latest answer is
  shown. A package of that name installed from elsewhere is a warning, not a refusal: pick another name,
  or make it anyway and choose which to keep when it installs;
- **Licence**: MIT for code, CC-BY-4.0 for models and subsystems, both for a mix; you can change it. A
  package you make is always free;
- **Where**: in a hub, its ``packages/<name>``, added to the hub's ``hub.toml`` so it travels with the hub;
  otherwise a folder you pick (the last one is remembered). In a browser you type its path. An example
  opened in place, or a hub Julix may not write, offers a folder only;
- **Install it for me now**, on.

**Make package** is greyed until a file is chosen, the name is one it takes and, outside the hub, a folder
is picked. It runs ``paperboat package make``, which copies the files and never moves them. If it is
refused, a note says why in make's own words, *nothing was written*, and the dialog stays. Otherwise the
package is installed for you (``paperboat package install --from``) while a note says so, and then *mytools
0.1.0 made · in Pump study/packages/mytools · installed for you · 1 add-on* (the version make wrote, from its answer or
the made package's manifest, and the add-ons the install put in; when it put none in, the note is a warning, *installed,
but no add-on went in*, and names ``paperboat package status``), with **Show in Packages** (the
Launcher's Packages page) and **Save as .pbpkg…** (``paperboat package pack`` into a folder you pick, one
file to share). With **Install it for me now** off, the note says only where it was made. An install
refused after the make says *not installed* and why; the package stays where it was made. The dialog and its
notes are the same as in every Paperboat app. Each
``using`` in your files must be installed already, or the install is refused, naming it. The files are
included in their names' order, so a file that uses another's function comes after it (``1-types.jl``,
``2-fit.jl``). Once installed, ``using Mytools`` works in every folder.

Editor
------

.. note:: Not written yet: cells (``##``), running a script, a cell or a line, errors in the margin.

**Undo and redo.** Each script keeps its own undo (:kbd:`Ctrl Z`, :kbd:`Ctrl Shift Z`), its cursor and
where it was scrolled while another script shows, for as long as the window is open; a renamed script keeps
them. A script changed on disk while it is open (another editor, git) comes in at once as one more step:
Ctrl Z goes back to what you had. One that went to the trash and came back starts afresh. What you type is saved
once you pause; show another script before that and it is saved as you leave it.

**Preview tabs.** A script you only look at opens in a *preview* tab, its name in italic: a click or
:kbd:`Enter` on it in Files, a file picked in search (:kbd:`Ctrl K`), a run's error line, a debug stop in
another file, a breakpoint or a frame (double-click) in the Debug tab. The next one opened that way takes
its place, so browsing a folder leaves one tab, not twelve; with no preview, it opens right of the shown tab. A script already open just shows. The preview
becomes a normal tab, where it is, when you type in it, double-click its tab or the file in Files, pin
it, run it, or choose **Keep open** (the tab's menu, :kbd:`Ctrl K`, or :kbd:`Enter` on the shown preview
tab). New script, Open file…, Open to the side and a file from Switch app… open kept. Up to twelve kept
tabs stay open; past that the leftmost one that is neither pinned nor shown closes. **Settings › Editor ›
Preview tabs** turns previews off.

Console
-------

:kbd:`Tab` completes the name before the cursor, and turns a LaTeX name into its symbol, as the editor does:
``\pi`` then :kbd:`Tab` gives ``π``. With several matches, what they all start with goes in and the rest are
listed under the line.

.. note:: Not written yet: history, multi-line input, interrupting a run.

Variables
---------

.. note:: Not written yet: the session's variables, how they update after a run.

**Shared with Simplicial.** While a Simplicial station runs on this computer, the session's variables
go to it after every run: numbers, booleans, text (one line), and real arrays as a matrix by its rows
(a vector is a column), up to 4096 values; a larger array goes as its size only, so share a slice. In
Simplicial they show under **From Julix** in the Variables card, and a block's setting can be bound to
one; a variable the flow defines itself wins. They go when Julix closes or its session restarts.

Folders and hubs
----------------

Julix works in one place at a time: a folder on this computer, or a hub (with Malachite installed). With
none, the **Start** page fills the window: Open folder…, Open file…, New script, Connect to a hub…, and
the folders, hubs and scripts you opened lately. The list is shared: the other Paperboat apps show the
same folders and hubs, and each its own files.

The **File** menu is the same in every app: New script, Open file…, Open folder…, Open recent, Connect to
a hub…, Save, Save as…, Close file, Close folder, Settings…. The well after the menu bar names the folder
or the hub; its menu opens another, connects, or closes it (back to Start).

- **Open file…** in a folder asks first, when you have hubs: a local file, or connect to a hub. A script
  from outside the folder brings its folder (or its hub, when it lies in one) along.
- **In a hub**, Open file… and Save as… show Julix's own picker over the hub, never the system's; the
  hub's menu switches to another hub, makes a new one, opens it in Malachite, or goes back to a local
  folder (**Use a local folder instead…**). **Close hub** goes back to Start. Only Julix switches; the
  other apps stay where they are.
- **In a Paperboat window** the system's dialogs pick files and folders. In a browser, type the path;
  Save as… downloads the script.
- Closing a script with changes not yet saved asks: Save, Don't save, or Cancel.

The theme is shared too: what you choose in one app is the theme every app starts in. Without Malachite,
Julix says nothing about hubs.

Settings
--------

**File › Settings…** (:kbd:`Ctrl ,`) opens one window with its pages on the left; a change applies at
once, there is no Save.

- **General**: the theme, Light, Dark or System (it follows the computer), and the interface scale, Compact (75 %), Default or Large (125 %), which sizes text, icons and keys alike. Both
  apply to every Paperboat app; **View › Theme** lists the same three themes.
- **Julix**: the Julia it runs on (Paperboat's Julia runtime; a session starts for each folder) and the
  project, which is the folder itself. Before the folder's first session Julix makes sure you have JulixPlot:
  from the ``julixplot`` package (``paperboat package install julixplot``), once for you and every folder, so the
  project needn't list it. Julix installs it only when your indexes have it (``paperboat package search
  julixplot``) and the install would bring JulixPlot, so a Paperboat or indexes without it show no error; and it
  counts it only when JulixPlot is there (``paperboat addon list julia-package``). Otherwise Julix adds JulixPlot to the
  project itself, at the release the package pins (JulixPlot.jl v0.2.0). To install it yourself, for every folder,
  from its repository at a release: ``paperboat package add julia https://github.com/paperboatlab/JulixPlot.jl@v0.2.0``
  (Paperboat 0.5.0 or later: the repository at that tag's commit; ``paperboat addon add julia-package …`` is the same).
  Installing it by name, ``paperboat package install julixplot``, comes later, once paperboat-index publishes its
  ``julixplot`` entry. JulixPlot isn't in Julia's General registry, so ``paperboat package add julia JulixPlot`` by
  name fails; once your indexes have ``julixplot`` it says to install that package instead. A project that lists JulixPlot gets
  what its ``Manifest.toml`` records when Paperboat doesn't have it yet (an example's pinned JulixPlot); every
  other package is added and removed in Paperboat Launcher › **Runtimes** › **julia** › **Packages**, the
  one package manager for Julia (choose the folder there as the project).
- **Editor**: the code's colours, font, size and line height; tab size, wrapping, autocomplete, closing
  brackets and lint (Julia's parser); **Preview tabs** (on by default: a file you only look at opens in one
  italic tab); and the **Keys**: Standard, Vim or Helix. Vim and Helix show their mode and the ``:`` line
  under the code, ``:w`` saves, and Julix's own keys (:kbd:`Ctrl Enter`,
  :kbd:`Shift Enter`, :kbd:`F5`, :kbd:`F1`…) still work in every mode. They are kept in ``julix.toml``
  (``~/.config/paperboat/``), so every Julix window has them; edit it by hand and Julix reads it again when
  its window regains focus.
- **Hub**, while Julix works in a hub: its name and folder, **Switch hub…** and **Close hub**. The hub's
  own settings (its author, how long it keeps versions) are set in Malachite.
- **Shortcuts**: every key Julix answers, by menu. **Help › Keyboard shortcuts** (:kbd:`Ctrl /`) opens
  this page; in the script :kbd:`Ctrl /` comments the lines instead.

Keyboard shortcuts
------------------

.. list-table::
   :header-rows: 1

   * - Key
     - Does
   * - :kbd:`F5`
     - Run the script (Kernel › Run the script); while a debug run waits, Continue
   * - :kbd:`Ctrl Shift Enter`
     - Run the script, every cell (in the script; :kbd:`Cmd Shift Enter` on a Mac), as Malachite's Run all cells
   * - :kbd:`Ctrl Enter`
     - Run the cell at the cursor
   * - :kbd:`Shift Enter`
     - Run the line, or the selection
   * - :kbd:`Ctrl F5`
     - Start debugging; while a debug run waits, :kbd:`F10` steps over, :kbd:`F11` into, :kbd:`Shift F11` out, :kbd:`F6` pauses and :kbd:`Shift F5` stops
   * - :kbd:`F9`
     - Add or remove a breakpoint on the line (in the script)
   * - :kbd:`Ctrl .`
     - Run controls (Kernel › Run controls)
   * - :kbd:`Ctrl N`
     - New script
   * - :kbd:`Ctrl O`
     - Open file…
   * - :kbd:`Ctrl Shift O`
     - Open folder…
   * - :kbd:`Ctrl S`
     - Save
   * - :kbd:`Ctrl Shift S`
     - Save as…
   * - :kbd:`Ctrl Z`
     - Undo: in the script, its own; in Files, the last step there (rename, move, new, Duplicate, Move to trash)
   * - :kbd:`Ctrl Shift Z`
     - Redo, the same way
   * - :kbd:`F2`
     - Rename the file or folder (in Files)
   * - :kbd:`Del`
     - Move to trash (in Files); it doesn't ask, :kbd:`Ctrl Z` brings it back
   * - :kbd:`Ctrl` click, :kbd:`Shift` click
     - Choose several files in Files (also :kbd:`Shift Up`/:kbd:`Down`, :kbd:`Ctrl Space`, :kbd:`Ctrl A`; :kbd:`Escape` lets go): Make a package from these…
   * - :kbd:`Ctrl W`
     - Close the script (in a Paperboat window; a browser keeps the key)
   * - :kbd:`Ctrl K`
     - Search the folder, or run a command
   * - :kbd:`Ctrl Shift E`
     - Show files: the Files panel, shown if hidden, the focus in it (also the folder key in the bar's well)
   * - :kbd:`Ctrl B`, :kbd:`Ctrl Alt F`, :kbd:`Ctrl J`, :kbd:`Ctrl Alt B`
     - Hide or show Files, Figure, Console, Workspace (View menu)
   * - :kbd:`Ctrl Shift F`
     - Focus mode (View › Focus mode; :kbd:`Cmd Shift F` on a Mac): Files, Figure, Console and Workspace collapse and the script takes the window; the same key opens them again as they were, sizes included. It works in the script too, in Standard, Vim and Helix keys, and :kbd:`Escape` doesn't leave it
   * - :kbd:`Alt A`
     - Switch app…: the apps running on this folder or hub, and its recent files
   * - :kbd:`Alt Left`
     - Back to the app a morph came from (also the mouse's back button)
   * - :kbd:`Ctrl F`
     - Find and replace (in the script)
   * - :kbd:`F1`
     - Julia's docs (Help › Julia's docs)
   * - :kbd:`Ctrl ,`
     - Settings
   * - :kbd:`Ctrl /`
     - Keyboard shortcuts (Settings › Shortcuts lists them all); in the script, comment the lines
