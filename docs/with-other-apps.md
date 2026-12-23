# Work with other apps

What Julix takes from the other Paperboat apps and gives to them. Each app's own side is in its docs.

## Paperboat

Paperboat installs and opens Julix, keeps the Julia runtime and its packages, and gives every app the same window, hubs and settings. A file another app opens (a `.mo`, `.psf`, `.pst` or `.md`) opens in that app from **Files**; your typing is saved first. {menu}`Settings > General` says whether it shows here first and whether this window becomes that app or a new one opens. {kbd}`Alt A` goes to the other apps on the same folder or hub, and {kbd}`Alt Left` goes back to the app this window came from. See [apps and sessions](pb:paperboat/develop/architecture#app-sessions).

## Malachite

**Julix works in a hub.** With Malachite installed, {menu}`File > Connect to a hub…` opens one, so scripts sit beside the notes, data and results they belong to. Malachite records the scripts' history with the notes', and they share one trash, and the Hubs window opens the same hub in Malachite.

**A note runs a script.** A note that embeds a script shows it as a run card, which runs in the hub's own Julia session, not Julix's, from the script's folder, with its output and figures under the card: the card has what the script defines, not what Julix's session holds. A link to a `.jl` file opens it in Julix. See [run cells](pb:malachite/guides/run/run-cells).

## Simplicial

**Julix's variables reach a running flow.** While Julix is open and a Simplicial station runs on this computer, the session's variables go to it after every run: finite numbers, `true` and `false`, short one-line text, and real vectors and matrices up to 4096 values (a vector as a column). A larger array goes as its size only, so share a slice. The names `t`, `pi` and `e` are not sent. In Simplicial they show in the variables list under **From Julix**, a block's setting can use one, and a variable the flow defines wins. They go when Julix closes or its session restarts. See [variables](pb:simplicial/guides/write/use-variables).

**Stations and flows from a script.** JulixBase runs a station's `.pst` and `.psf` files with the same bits as Simplicial: [Simulate a station](guides/run/simulate-a-station.md). `set_variable!` writes a gain into a flow file.

## Articula

**A linear model in, a gain out.** Articula exports a model's A, B, C and D at an operating point as a Julia file, by default `<model>-lin.jl` in the model folder's `out/`. `include` it in a script and design a controller. Write the gain `K` to a `.toml` file and Articula imports it into the model. See [export](pb:articula/guides/share/export-a-linear-model).

A station Articula exports runs in Julia with [Station](reference/functions/station.md).

## Results files and Cell

A `.pbr` results file is the file the apps pass to each other: Julix writes one from a Board or with `save_results` and reads any with `load_results`. When files are linked between apps, open the linked file from its app.

## See also

- [Save results to a file](guides/share/save-results.md)
