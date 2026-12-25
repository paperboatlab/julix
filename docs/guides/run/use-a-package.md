# Use a Julia package

Julia's packages bring what the language itself doesn't have: tables of data, solvers, optimisation, plots. Add a package once, and the scripts of every folder can load it with `using`. JulixPlot and JulixBase are there from the start.

## Install what a script names

This script finds the time when a filling tank passes 4 cm. It uses Roots, a package that finds where a function is zero:

```julia
using Roots

level(t) = 5 * (1 - exp(-t / 14))
find_zero(t -> level(t) - 4, 20)
```

While you don't have Roots, a line above the script says *fill.jl needs 1 package. It can't run without it.* Below that, each missing package has a row with a button.

> [!note] Picture: julix-use-a-package-needs
> **Shows:** the script `fill.jl` below the line that says it needs one package, with the row of Roots and its button.
> **State:** a folder `tank` with `fill.jl`, the script printed above; a copy that doesn't have Roots; open `fill.jl` and wait for the line (the first lookup asks Julia's registry, so it needs a connection and can take a while). Don't press Install.
> **Labels:** 1 the sentence of the line, 2 **Install Roots**, 3 **×**.
> **Crop:** the panel Script with the line above it.
> **Alt:** A script that starts with using Roots, below a line that offers to install the package Roots.
> **Caption:** A script that names a package you don't have says so (1). One press installs it (2), and **×** hides the line (3).

1. Press **Install Roots**. The row says how far it is, for example *installing: downloading* and then *installing: compiling 4 of 7*, and at the end *installed*. The line then goes.
2. Press {kbd}`F5`:

```text
22.5321307740774
```

The 20 in `find_zero` is the time where the search starts. The package is there for the scripts of every folder, and the session that runs can use it at once. With two or more packages missing, **Install all** installs them one after the other.

### When the line comes

Julix reads the `using` and `import` lines of the script when you open it, when you leave such a line that you changed, when a run starts, when the text is changed from outside, and when packages come or go. It doesn't look while you type, and opening or running never waits for it.

No line comes for:

- a package that the script can load already, such as Julia's own, JulixPlot and JulixBase, one that you added, or one that the folder's [project files](#use-the-versions-a-folder-asks-for) bring
- a name that isn't in Julia's General registry, the public list of packages: a module of your own, or a package that you add from its address
- a script that calls `Pkg.activate`, which chooses its own list of packages
- a computer that can't ask the registry, for example without a connection

**×** hides the line until the script opens again. When an install is refused, its row says *can't be installed* and why, **Details** shows all of it, and nothing on your computer changed. Open the script again, and the **Install** button is back. An install that writes nothing new for ten minutes is stopped, and you can try again.

In a [[concepts/shared-hubs|shared hub]], a guest who may run code sees the line, but installing changes your computer, so only you can press **Install**.

## Add a package

You can also add a package before any script names it:

1. In the Paperboat Launcher, open **Runtimes**, choose **julia** and open **Packages**.
2. Press **Add packages** and type a name into **Search Julia packages**, for example `Roots`.
3. Press **Add** beside the package you want. For a certain version, type it with the name: `Roots@2.2`.

In a terminal, one command does the same:

```sh
paperboat addon add julia-package Roots
```

A notification in Julix says when the package is ready. The open session can use it at once, and the editor completes its names. In a script, write `using` and the package's name at the top. The first `using` of a session takes a moment, because Julia loads the package then.

Some Julia packages come in a Paperboat package, together with other things. `optimization` has JulixOptim, with `quadprog`, `linprog` and `fmincon`, and it has blocks for Simplicial. [Install a Paperboat package](pb:paperboat/guides/packages/install) says how to get one.

## Packages that come with Julix

Two packages are installed together with Julix, for the scripts of every folder:

| Package | What it is for |
| --- | --- |
| JulixPlot | [[guides/see-results/draw-a-figure\|Figures]] |
| JulixBase | [[concepts/time-series\|Time series]] with units, [[concepts/stations-in-julia\|stations]] and flows, and results files. [[reference/functions/index\|Functions]] lists all that it has. |

You load them like any other package:

```julia
using JulixBase
Series([0.0, 1.2, 1.9]; dt = 0.1, name = "speed", unit = "m/s")
```

```text
Series(speed: 3 samples, m/s, linear, 0–0.2 s)
```

An update of Julix brings the versions that belong to it, and when you remove Julix, they go too.

### After an install without a connection

Both packages come over the network. Without a connection Julix is installed without them, and it tries again when Julia starts. If that fails too, a notification says *JulixBase isn't installed*. Scripts run, but not those that load it. As soon as you are online, run this in a terminal, and then the script again:

```sh
paperboat package doctor --fix
```

### A JulixBase that you added yourself

If you added JulixBase from its address before it came with Julix, your copy stays: an update of Julix leaves it alone, and your scripts go on using it. To use the one that comes with Julix, take yours out:

```sh
paperboat addon remove julia-package JulixBase
```

When you can do this depends on your version of Paperboat, which `paperboat --version` prints:

- **0.17.0 or later:** at any time. If you have updated Julix already, the one that comes with it takes the place of yours at once.
- **Older than 0.17.0:** only before you update Julix. After that the command refuses. [Update Paperboat](pb:paperboat/guides/install/update) and run it again, or remove Julix, run the command, and install Julix again. Your folders stay as they are.

## Use the versions a folder asks for

A folder can bring its own list of packages: `Project.toml` names them, and `Manifest.toml` fixes every version. Both are Julia's own files. When a folder has them, Julix gets those versions before its first session, and `using` takes them before the ones you added for all folders. So a script you get from somebody else runs with the packages it was written for.

## Update or remove a package

Both are done in the same place of the Launcher. Julia keeps what it has loaded until it ends, so an update takes effect after a restart. The notification offers **Restart session**. See [Update and remove packages](pb:paperboat/guides/packages/update-remove).

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Package … not found in current path* | The package isn't installed. Press **Install** in the [line above the script](#install-what-a-script-names), or add it in the Launcher or with `paperboat`. `Pkg.add` in a script can't install it, because the session has no network. |
| **Julia packages…** in the **Kernel** menu is grey | Julix has no package manager of its own. **Manage runtimes…**, beside it, opens the Launcher's **Runtimes**. |
| *Julia's package manager stopped* | The packages in the folder's `Project.toml` don't go together, or there was no network. The REPL has all that Julia's package manager printed. See [the message](../../reference/messages.md#julix.msg.package-manager-stopped). |

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [Add a Julia package](pb:paperboat/guides/packages/runtime-package)
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
- **Reference:** [[reference/functions/index|Functions]] of JulixBase
