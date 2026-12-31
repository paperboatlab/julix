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

![A script that starts with using Roots, below a line that offers to install the package Roots.](../../shots/julix-use-a-package-needs-light.webp)

*A script that names a package you don't have says so (1). One press installs it (2), and **×** hides the line (3).*

1. Press **Install Roots**. The row says how far it is, for example *installing: downloading* and then *installing: compiling 4 of 7*, and at the end *installed*. The line then goes.
2. Press {kbd}`F5`:

```text
22.5321307740774
```

The 20 in `find_zero` is the time where the search starts. The package is there for the scripts of every folder, and the session that runs can use it at once. With two or more packages missing, **Install all** installs them one after the other.

### When the line comes

Julix reads the `using` and `import` lines of the script when you open it, when you leave such a line that you changed, when a run starts, when the text is changed from outside, and when packages come or go. It doesn't look while you type, and a `using` line that you are still writing is left alone, also when somebody else changes the script meanwhile. Opening and running never wait for it.

Sometimes Julix can't ask about a name at once: a computer's first question to Julia's public list of packages can take long, and GitHub, where the list is kept, answers only so many requests an hour. Julix then looks again by itself while the script is open, after half a minute, after 2 minutes and then every 10, and the line comes when the answer is there.

No line comes for:

- a package that the script can load already, such as Julia's own, JulixPlot and JulixBase, one that you added, or one that the folder's [project files](#use-the-versions-a-folder-asks-for) bring
- a name that isn't in Julia's General registry, the public list of packages: a module of your own, or a package that you add from its address
- a script that calls `Pkg.activate`, which chooses its own list of packages
- a computer that can't ask the registry, for example without a connection, for as long as it can't

In a low window the rows of the packages give way, so that three lines of the script stay in view, and only the head of the line is left. **Install all**, which is there from two packages on, stays in it.

**×** hides the line until the script opens again. When an install is refused, its row says *can't be installed* and why, **Details** shows all of it, and nothing on your computer changed. Open the script again, and the **Install** button is back. An install that writes nothing new for ten minutes is stopped, and you can try again.

In a [[concepts/shared-hubs|shared hub]], those who may run code see the line. Installing changes the computer that shares, so only the host installs: a guest has no button, and each row says *isn't installed. The host has to install it.* With invitation links, the host presses **Install** from their own browser. With a developer code, add the package on the computer that shares, as below.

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

With a hub of yours open, a Paperboat package that you install from an [[guides/organise/open-an-example#find-more-examples|example]] or with {kbd}`Ctrl K` is also added to the packages that the hub needs. So the others who have the hub see that it uses the package.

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

You can do this at any time. If you have updated Julix already, the one that comes with it takes the place of yours at once.

## Use the versions a folder asks for

A folder can bring its own list of packages: `Project.toml` names them, and `Manifest.toml` fixes every version. Both are Julia's own files. When a folder has them, Julix gets those versions before its first session, and `using` takes them before the ones you added for all folders. So a script you get from somebody else runs with the packages it was written for.

## Update or remove a package

Both are done in the same place of the Launcher. Julia keeps what it has loaded until it ends, so an update takes effect after a restart. The notification offers **Restart session**. See [Update and remove packages](pb:paperboat/guides/packages/update-remove).

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Package … not found in current path* | The package isn't installed. Press **Install** in the [line above the script](#install-what-a-script-names), or add it in the Launcher or with `paperboat`. `Pkg.add` in a script can't install it, because the session has no network. |
| The line above the script has no **Install** button | You are a guest in a [[concepts/shared-hubs\|shared hub]], where the host installs. Or the window is too low to show the rows of the packages: make it taller. |
| **Julia packages…** in the **Kernel** menu is grey | Julix has no package manager of its own. **Manage runtimes…**, beside it, opens the Launcher's **Runtimes**. |
| *Julia's package manager stopped* | The packages in the folder's `Project.toml` don't go together, or there was no network. The REPL has all that Julia's package manager printed. See [the message](../../reference/messages.md#julix.msg.package-manager-stopped). |

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [Add a Julia package](pb:paperboat/guides/packages/runtime-package)
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
- **Reference:** [[reference/functions/index|Functions]] of JulixBase
