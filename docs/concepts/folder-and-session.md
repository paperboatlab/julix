# The folder and its session

Julix works in one folder at a time and has one running Julia for it, the **session**. Everything you run in the folder goes there, and every variable you see comes from there. This page explains what that means for your files and packages, and when Julia starts.

## One folder, one session

All scripts of the folder and the REPL share the session. A variable that one script makes is there for the next one:

```julia
# measure.jl
level = [0.0, 1.35, 2.35, 3.07, 3.6]
```

```julia
# report.jl, run after it
maximum(level)
```

```text
3.6
```

The session belongs to the folder. When you open the folder a second time, for example in another tab of your browser, you see the same variables there. When you open another folder in the window, the session of the first one ends, and its variables are gone. Two windows on two folders have two sessions, which know nothing of each other.

A [hub](pb:paperboat/concepts/hubs), a folder that Paperboat keeps as one project, works in the same way: one hub, one session.

## What the session can reach

Julia runs in a container, a closed room on your computer with a view of one folder only:

![[diagrams/folder-and-session-1.diagram.svg]]

*The session reads and writes the open folder. The rest of the computer and the network are out of its reach.*

- **The open folder** can be read and written. A file that a script writes lands there and belongs to you.
- **Other folders** don't exist for the session. To read `~/Downloads/level.csv`, copy it into the folder first.
- **The network** is closed. That is why a script can't download data or install a package: Paperboat does that outside, when you [[guides/run/use-a-package|add a package]].
- **Memory and processors** are limited to 4 GB and two processors.

So you can open a folder that somebody sent you and run its scripts without putting your other files at risk. The container comes from Podman or Docker. Without one of them, Paperboat uses the Julia that is installed on your computer; that Julia can reach whatever you can. Only in a [[concepts/shared-hubs|shared hub]] there is no Julia without a container. [Runtimes](pb:paperboat/concepts/runtimes) has more on this.

## Where paths start

A script runs in the folder it is in. `"level.csv"` means the file beside the script, and `include("response.jl")` takes the script beside it, wherever you start the run. The REPL runs in the top folder. In a script, `@__DIR__` gives the script's folder.

A `cd` in a script holds for the rest of the run, and for the cells, lines and expressions that you run after it. The next run of the whole script starts in the script's folder again. A path to the file, such as `joinpath("data", "level.csv")`, works in every case, so it is better than `cd`.

## Which packages it uses

`Project.toml` and `Manifest.toml`, when the folder has them, say which packages it needs and in which versions. They are Julia's own files, and they make the folder a project that gives the same results on another computer. Packages that you add with Paperboat are there for every folder, whether it has these files or not.

## When Julia starts

Opening a folder never runs code that came with it. Julia starts by itself only in a folder where you have run something on this computer, and only while its package files are as they were then. In every other folder it waits for your first run.

The first start takes the longest, because Julix gets the packages ready. You can start a run meanwhile: it waits, and begins as soon as Julia is ready.

## What stays when the session ends

A session ends when you restart Julia or open another folder in the window. When you close the last window on a folder or a hub, Julix ends, with all that it started. While something still runs, closing asks first, and if you have unsaved changes too, one question covers both. A session that you started in a terminal with `--no-open` goes on until you stop it. [See and stop what runs](pb:paperboat/guides/launcher/sessions#close-the-last-window) in the Paperboat guide has more.

| Gone | Still there |
| --- | --- |
| Variables, functions and loaded packages | Your files |
| The list of runs in the REPL | [[concepts/figures\|Figures]], in the **Figures** tab |
| | [[concepts/boards\|Boards]], and the cards you pinned |

To keep values, write them to a file: see [[guides/share/save-results|Save results]]. Julix keeps its own files, such as the figures, in `.julix` inside the folder, and in a hub in `.paperboat/julix`. [[reference/formats|File formats]] lists them.

## See also

- **Topics:** [[guides/run/stop-or-restart|Stop a run or restart Julia]], [[guides/organise/open-a-folder|Open a folder or a hub]], [[guides/share/write-files|Read and write files from a script]]
- **Concepts:** [[concepts/cells-and-runs|Cells and runs]], [Sessions](pb:paperboat/concepts/sessions)
