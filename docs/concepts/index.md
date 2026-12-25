# Concepts

How Julix works, and why: cells and runs, the session, figures, Boards, time series, stations and shared hubs.

You can use Julix without reading these pages. They help when something surprises you: a variable that is still there after you deleted its line, a card that changed when you ran a script again, a series that has no value between two samples. Each page explains one idea with a small example, and says what follows from it for your work.

![[diagrams/index-1.diagram.svg]]

*Scripts and the REPL work in one session. Its variables and figures show in the Workspace, and go on a Board when you drag them there.*

## Topics

### Scripts and the session

```toctree hidden
[[concepts/cells-and-runs]]
[[concepts/folder-and-session]]
[[concepts/from-matlab]]
```

- [[concepts/cells-and-runs|Cells and runs]]: what runs, what stays afterwards, and why a cell can give another result than the script
- [[concepts/folder-and-session|The folder and its session]]: what Julia can reach, which packages it uses, and when it starts
- [[concepts/from-matlab|Julix for MATLAB users]]: what is called what, and the differences you meet on the first day

### Results

```toctree hidden
[[concepts/figures]]
[[concepts/boards]]
[[concepts/time-series]]
```

- [[concepts/figures|Figures]]: when a figure appears, and how long it stays
- [[concepts/boards|Boards]]: cards that follow your runs, and cards that don't
- [[concepts/time-series|Time series]]: values with their times, and the rule for what lies between two samples

### Models and people

```toctree hidden
[[concepts/stations-in-julia]]
[[concepts/shared-hubs]]
```

- [[concepts/stations-in-julia|Stations in Julia]]: why a model gives the same numbers here as in Simplicial
- [[concepts/shared-hubs|Julix in a shared hub]]: where the code runs, who may run it, and what the others see

## Related information

- [[getting-started|Getting started with Julix]]
- [Concepts](pb:paperboat/concepts/index) in the Paperboat guide: hubs, packages and runtimes, the same in every app
