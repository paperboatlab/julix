# Make a package

Functions that you copy from script to script belong in a package. Choose the `.jl` files in **Files**, give the package a name, and every script in every folder can load them with `using`.

## Write the files

A package is made from files that define functions. These two describe the step response of a first-order system. The first, `response.jl`, computes it:

```julia
"""
    response(t, K, τ; start = 0)

The answer of a first-order system to a step at the time `start`: gain `K`, time constant `τ`.
"""
response(t, K, τ; start = 0) = t < start ? zero(K) : K * (1 - exp(-(t - start) / τ))
```

The second, `fit.jl`, goes the other way and reads the gain and the time constant off samples:

```julia
"""
    fit_response(t, y; start = 0)

The gain is the last sample; the time constant is the time until 63.2 % of it is reached.
"""
function fit_response(t, y; start = 0)
    K = y[end]
    reached = findfirst(>=(0.632K), y)
    τ = t[reached] - start
    (; K, τ)
end
```

The text in triple quotes is a function's documentation, which Julix shows in **Help**. Leave figures and other work out of these files: it would run each time the package is loaded.

## Make the package

1. In **Files**, click `response.jl`, then click `fit.jl` with {kbd}`Ctrl` held. A folder that you choose stands for the files in it.
2. Right-click one of them and choose **Make a package from these…**.
3. Type the **Name**, `tank-models`. It can have lower-case letters, digits and hyphens. Under **It becomes** you see what Julia gets: a package `TankModels`.
4. Check the **Licence** and choose **Where** the package goes. In a [hub](pb:paperboat/concepts/hubs), a folder that Paperboat keeps as one project, that is the hub's own `packages` folder, and the package travels with the hub. It can also be any other folder.
5. Leave **Install it for me now** on, and press **Make package**.

> [!note] Picture: julix-make-a-package-dialog
> **Shows:** the dialog **Make a package** for two scripts.
> **State:** the hub `tank` with the files `response.jl` and `fit.jl` of this page; both chosen in Files with Ctrl click; the menu's **Make a package from these…** chosen; the name `tank-models` typed; nothing else changed.
> **Labels:** 1 the name, 2 the files, 3 what they become, 4 the licence, 5 where the package goes, 6 Install it for me now.
> **Crop:** the dialog.
> **Alt:** The dialog Make a package with two scripts, the name tank-models, a licence and the place in the hub.
> **Caption:** Two scripts (2) become one Julia package (3). In a hub, the package goes into the hub's own folder (5).

When the package is installed, a notification says *tank-models 0.1.0 made*. **Save as .pbpkg…** in it writes the package to one file, which others install from their Launcher.

## Use it

```julia
using TankModels

t = 0:0.1:120
y = response.(t, 4.97, 14.2; start = 5)
fit_response(t, y; start = 5)
```

```text
(K = 4.968489284212759, τ = 14.2)
```

The gain comes out a little low, because after two minutes the level is still rising towards 4.97.

## What the package has

- **All functions at the top level of the files** are there after `using TankModels`. For a type or a constant, write the package's name first, as in `TankModels.Tank`.
- **The files are read in the order of their names.** When a file needs a type or a constant from another one, name it so that it comes later.
- **The packages that your files load** with `using` belong to it, and have to be installed.
- **The files are copies.** To change the package, edit the copies in its folder, `packages/tank-models/julia-package`, raise the `version` in `paperboat-package.toml` beside it, and run `paperboat package update tank-models` in a terminal.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| **Make a package from these…** is grey | No file is chosen in **Files**. |
| **Make a package from these…** isn't in the menu of a file | You are a guest in a [[guides/share/share-a-hub\|shared hub]]. Only the person who shares it can make packages. |
| *TankModels uses Roots, which isn't installed* | Your files load a package that you don't have. [[guides/run/use-a-package\|Add it]], then install yours from **Packages** in the Launcher. It is still in the folder where it was made. |
| **Make package** is grey, and the dialog says *tank-models is already in this folder.* | That place has a folder with the package's name. Choose another name or place, or change the package you have. |
| *TankModels.jl is the package's own file: rename yours* | Paperboat writes a file with the name of the Julia package, so none of yours can have it. |

## See also

- **Topics:** [[guides/run/use-a-package|Use a Julia package]], [Make a package in the other apps](pb:paperboat/guides/packages/make), [Share a hub](pb:paperboat/guides/hubs/share)
- **Concepts:** [Packages](pb:paperboat/concepts/packages)
