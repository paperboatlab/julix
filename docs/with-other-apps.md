# Work with other apps

Your scripts, figures and results are ordinary files, and the other Paperboat apps open the same folder. A gain that you compute here can drive a flow in Simplicial, a script can take a model apart that was made in Articula, and a note in Malachite can hold the script together with its results.

![[diagrams/with-other-apps-1.diagram.svg]]

*What Julix takes from the other apps, and what it gives them.*

## Go to another app

{kbd}`Alt A` lists the other apps. The one you choose opens on the same folder or [hub](pb:paperboat/concepts/hubs), and {kbd}`Alt Left` takes you back. The search ({kbd}`Ctrl K`) finds the other apps and their examples too. In **Files** you see the files of all apps: click a model or a flow, and Julix shows what it is, with a button that opens it in its own app. [Switch to another app](pb:paperboat/guides/organise/switch-app) has more on this.

## Use a script's values in a flow

Simplicial runs *flows*: blocks joined by wires, such as a controller around a machine. While Julix is open on the same computer, Simplicial also knows the variables of its session. This script computes the gains of a controller that holds a cart of 1.1 kg in its place, as fast as `ωn` says and with the damping `ζ`:

```julia
m = 1.1            # mass of the cart in kg
ωn, ζ = 6.0, 0.7   # natural frequency in rad/s and damping
kp = m * ωn^2
kd = 2ζ * ωn * m
```

```text
9.239999999999998
```

After the run, `kp` and `kd` stand under **From Julix** in Simplicial's list of variables, and a block takes `kp` as one of its settings. For a faster cart, change `ωn`, run the script again, and start the flow again.

Numbers, `true` and `false`, short texts, and vectors and matrices up to 4096 values get through. The names `t`, `pi` and `e` don't, because a flow has its own. When the flow has a variable of the same name, the flow's own counts. The values are gone when you close Julix or restart Julia. The other side is in [Use variables](pb:simplicial/guides/write/use-variables).

## Run a station or a flow from a script

A *station* is a file with a model that can be simulated, such as a motor or a cart with a pendulum. Simplicial makes stations, and Articula exports them from a model. The package JulixBase runs the same files in Julia, for example a hundred times with a hundred gains: [[guides/run/simulate-a-station|Simulate a station]] and [[guides/run/run-a-flow|Run a flow on a station]]. `set_variable!` writes a gain into the flow's file, where it stays.

## Design a controller for a model from Articula

Articula exports the linear form of a model as a Julia file with the matrices A, B, C and D. A script includes that file, computes the gain, and writes it to a small text file, which Articula brings back into the model. [Design a controller in Julix](pb:paperboat/workflows/controller-in-julix) goes through all of it with a motor.

## Put a script into a note

In a note in Malachite, the line `![[tank.jl]]` shows the script `tank.jl` as a card. The card has a button that runs the script, and the figures appear below it. It runs in a session that belongs to the notes, so it knows what the script defines and nothing of what you have in Julix's **Workspace**. A click on the script's name opens it in Julix. [Run a script from a note](pb:malachite/guides/run/run-a-script) shows it with an example.

When the folder is a hub, Malachite also keeps the earlier versions of the scripts, together with those of the notes: [Go back to an earlier version](pb:paperboat/guides/hubs/history).

## Pass signals on in a results file

A results file, `.pbr`, holds signals with their times, names and units. Simplicial saves the signals of a run in one, and `load_results` reads it in a script. The other way, `save_results` writes one, and a flow plays its signals. [[guides/share/save-results|Save results]] shows both functions, and [[guides/see-results/look-at-a-results-file|Look at a results file]] how to see the signals without a script.

## See also

- **Topics:** [[guides/share/save-results|Save results]], [[guides/run/simulate-a-station|Simulate a station]], [Work across apps](pb:paperboat/workflows/index)
- **Concepts:** [[concepts/stations-in-julia|Stations in Julia]], [[concepts/time-series|Time series]]
