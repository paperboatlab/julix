# Concepts

How Julix works, and why: cells and runs, the session, figures, Boards, time series, stations and shared hubs.

You can use Julix without reading these pages. They help when something surprises you: a variable that is still there after you deleted its line, a card that changed when you ran a script again, a series that has no value between two samples. Each page explains one idea with a small example, and says what follows from it for your work.

```mermaid
flowchart LR
  S["Script<br>cells"] -- run --> J["Session<br>variables"]
  R["REPL"] -- expression --> J
  J --> W["Workspace"]
  J --> F["Figures"]
  W -- drag --> B["Board"]
  F -- drag --> B
```

## Topics

### Scripts and the session

```toctree
[[concepts/cells-and-runs]]
[[concepts/folder-and-session]]
[[concepts/from-matlab]]
```

### Results

```toctree
[[concepts/figures]]
[[concepts/boards]]
[[concepts/time-series]]
```

### Models and people

```toctree
[[concepts/stations-in-julia]]
[[concepts/shared-hubs]]
```

## Related information

- [[getting-started|Getting started with Julix]]
- [Concepts](pb:paperboat/concepts/index) in the Paperboat guide: hubs, packages and runtimes, the same in every app
