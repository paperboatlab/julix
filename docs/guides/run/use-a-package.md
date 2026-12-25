# Use a Julia package

Julia's packages bring what the language itself doesn't have: tables of data, solvers, optimisation, plots. Add a package once, and the scripts of every folder can load it with `using`. JulixPlot and JulixBase are there from the start.

## Add a package

1. In the Paperboat Launcher, open **Runtimes**, choose **julia** and open **Packages**.
2. Press **Add packages** and type a name into **Search Julia packages**, for example `Roots`.
3. Press **Add** beside the package you want. For a certain version, type it with the name: `Roots@2.2`.

In a terminal, one command does the same:

```sh
paperboat addon add julia-package Roots
```

A notification in Julix says when the package is ready. The open session can use it at once, and the editor completes its names.

Some Julia packages come in a Paperboat package, together with other things. `optimization` has JulixOptim, with `quadprog`, `linprog` and `fmincon`, and it has blocks for Simplicial. [Install a Paperboat package](pb:paperboat/guides/packages/install) says how to get one.

## Load it in a script

Write `using` and the package's name at the top of the script. Roots finds where a function is zero. Here it finds the time when a filling tank passes 4 cm:

```julia
using Roots

level(t) = 5 * (1 - exp(-t / 14))
find_zero(t -> level(t) - 4, 20)
```

```text
22.5321307740774
```

The 20 is the time where the search starts. The first `using` of a session takes a moment, because Julia loads the package then.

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
| *Package … not found in current path* | The package isn't installed. `Pkg.add` in a script can't install it either, because the session has no network. Add it in the Launcher or with `paperboat`. |
| **Julia packages…** in the **Kernel** menu is grey | Julix has no package manager of its own. **Manage runtimes…**, beside it, opens the Launcher's **Runtimes**. |
| *Julia's package manager stopped* | The packages in the folder's `Project.toml` don't go together, or there was no network. The REPL has all that Julia's package manager printed. See [the message](../../reference/messages.md#julix.msg.package-manager-stopped). |

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [Add a Julia package](pb:paperboat/guides/packages/runtime-package)
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
- **Reference:** [[reference/functions/index|Functions]] of JulixBase
