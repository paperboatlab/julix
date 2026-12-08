Getting started
===============

Install and open it with the Paperboat CLI (or the Launcher's Apps page). Installing pulls the Julia
runtime too.

.. code-block:: sh

   paperboat app install julix
   paperboat app open julix [<folder>]      # http://127.0.0.1:30473; no folder: the Start page
   paperboat app stop julix

Your first script
-----------------

- Open a ``.jl`` from **Files**, or make a new one. A click opens it in a preview tab (its name in
  italic) that the next file you click replaces; a double click, or typing in it, keeps it open.
- :kbd:`F5` runs the script, :kbd:`Ctrl Enter` the cell at the cursor (a cell starts at a ``##``
  line), :kbd:`Shift Enter` the line or the selection. :kbd:`Ctrl Shift Enter` runs the script too.
- :kbd:`Ctrl Shift F` (from 0.2.0) is focus mode: the panels collapse and the script takes the window;
  the same key brings them back.
- The console runs an expression in the same session.

.. note:: Not written yet: a first script end to end, with a screenshot.

The folder
----------

Julix opens a folder of ``.jl`` scripts, or a hub. Without
a folder it opens on the Start page; **File › Open folder…** (:kbd:`Ctrl Shift O`) picks one
and switches at any time, without a restart. ``/?open=<path>`` opens a file: a path in the folder, or a
whole path, which brings its folder along.

From 0.3.0 (with Paperboat 0.5.0), a script writes into the folder you opened, as you: a figure saved with ``save("figure.svg", fig)``, or a CSV
it writes, lands beside the script, where you find it, and the file is yours. Code runs in its file's folder, so a
plain name such as ``"figure.svg"`` means that folder. The rest stays as it was: Julia has no network. An example
opened in place is the exception: it stays read-only (below).

.. note:: Not written yet: what the session can see outside the folder.

The examples
------------

The examples open from the command search: press :kbd:`Ctrl K`, type ``example``, and pick
**Open example: <name>**. Julix asks Paperboat for them (``paperboat example list --app julix``); opening one
opens it where it is, in a new window. A line at the top says it is an example: run it as it is, or click
**copy it to <folder>** to change it. The copy goes into the folder you opened the example from (with no folder
open, Julix asks where) and opens in its own window. Without Paperboat there are none.

An example that came with a package shows the package's name beside it, in the search and on that line. The examples
of packages you don't have yet are listed after the rest, under **Examples in packages to install**
(``paperboat example list --app julix --index``, which
`paperboat#427 <https://github.com/paperboatlab/paperboat/pull/427>`_ adds). Opening one says what its package
adds and offers **Install and open**: the package installs as any install does, then the example opens.

An example opened in place is read-only: the editor takes no typing, and Save, New script, New folder, Rename,
Duplicate, Move to trash and dragging files are off. Running it changes nothing in it either: the run goes on in a
copy Julia makes in its own temporary folder, so what the script writes (its ``out/`` folder) stays there, and its
figures are kept outside the example. Code that writes into the example itself, by its whole path, fails with an
error that says it is read-only and to copy it (with Paperboat 0.2.0-beta.9 or later). Save as… saves a copy somewhere else. An example is never added to the recent
list, and an example hub is not listed with your hubs.
