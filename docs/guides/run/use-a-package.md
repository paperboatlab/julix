# Use a Julia package

Julia's packages bring what the language itself doesn't have: tables of data, solvers, optimisation, plots. Add a package once, and the scripts of every folder can load it with `using`.

## Add a package

1. In the Paperboat Launcher, open **Runtimes**, choose **julia** and open **Packages**.
2. Press **Add packages** and type a name into **Search Julia packages**, for example `Roots`.
3. Press **Add** beside the package you want. For a certain version, type it with the name: `Roots@2.2`.

In a terminal, one command does the same:

```sh
paperboat addon add julia-package Roots
```

A notification in Julix says when the package is ready. The open session can use it at once, and the editor completes its names.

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

JulixPlot, which draws the figures, comes with Julix. JulixBase, for time series, stations and results files, is [[guides/run/install-julixbase|installed from its repository]].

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

- **Topics:** [[guides/run/install-julixbase|Install JulixBase]], [Add a Julia package](pb:paperboat/guides/packages/runtime-package)
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
