# The folder and its session

Julix works in one folder or hub at a time, and holds one Julia session for it.

## What it is

The folder is the Julia project: its `Project.toml` and `Manifest.toml`, when it has them, say which packages it uses. Paperboat starts Julia for the folder from its Julia runtime. Every run, from any script or from the REPL, goes to that one session, one after the other.

```text
your folder ──── mounted, writable ───┐
  main.jl, data.csv                   │
  Project.toml, Manifest.toml    ┌────┴──────────────────────┐
                                 │ Julia session             │
Julix ── runs, one at a time ──▶ │ (Paperboat's Julia        │
      ◀─ output, variables, figures ─ runtime, in a container) │
                                 └───────────────────────────┘
```

## Why it works this way

- **You do not install Julia yourself.** Paperboat keeps it, with the packages you added. The session has no network. The folder you opened is the place it writes.
- **One session per folder** keeps what one run defines for the next: load data once, then fit and draw as often as you like.
- **The folder is the project**, so a folder you copy or share carries what it needs.

## What it means in practice

- **When Julia starts.** It starts by itself only when the package files (`Project.toml`, `Manifest.toml`, `LocalPreferences.toml`, `Artifacts.toml`) are as they were at the last start you asked for on this computer, and no package loads code from a folder inside this one or its hub. Otherwise it waits for your first run. Opening a folder never runs code that came with it.
- **The first start takes longer.** Julix gets the folder's packages ready and warms Julia up. Runs you start meanwhile wait. A start that fails says why, with **Retry**.
- **A script runs in its own folder.** Relative paths, `@__DIR__` and `include` are its file's. The REPL runs in the folder's top.
- **What a script writes lands in your folder, as you.**
- **Packages belong to Paperboat.** See [Use a Julia package](../guides/run/use-a-package.md).
- **Without a container engine**, Julia runs as the engine Paperboat has on your computer; see [Troubleshooting](../troubleshooting.md).
- **Julix keeps its own files** in `.julix/` (in a hub, `.paperboat/julix/`). See [Formats](../reference/formats.md).

## See also

- [Cells and runs](cells-and-runs.md)
- [Stop a run or restart Julia](../guides/run/stop-or-restart.md)
