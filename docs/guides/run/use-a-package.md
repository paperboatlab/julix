# Use a Julia package

Use this to add a package and load it in your scripts.

## Steps

1. Open {menu}`Runtimes > julia > Packages` in the Paperboat Launcher.
2. Add the package. In a terminal: `paperboat package add julia <name>`.
3. In a script, write `using <Name>` and run it.

## What you see when it worked

A notification in Julix says the package is ready. `using` finds it in the open session, with no restart, and the editor's and REPL's completions know it. A package installed for you is there in every folder.

## Variations

- **From a repository:** `paperboat package add julia <url>`, with `@<tag>` or `@<commit>` to fix the version.
- **An update** takes effect after a restart, because Julia keeps the version it loaded. The notification offers **Restart session**.
- **A removed package** stays loaded in a session that used it, until a restart.
- **A folder with a** `Manifest.toml` gets the packages it lists before its first session, at the versions it records.
- **JulixPlot**, Julix's plotting package, comes with Julix. If it is missing before a folder's first session, Julix installs the `julixplot` package for you when your package indexes have it; otherwise it adds JulixPlot to the folder's project. A folder whose `Manifest.toml` pins a JulixPlot version keeps it.

Julix has no package manager of its own: {menu}`Kernel > Julia packages…` is greyed and says where packages are managed. {menu}`Kernel > Manage runtimes…` opens the Launcher's **Runtimes**.

## If it doesn't work

- **Julia's package manager stopped:** see [the message](../../reference/messages.md#julix.msg.package-manager-stopped). The REPL has everything the package manager printed.
- **`using` fails after a** `Pkg.add` **in a script:** the session has no network. Add packages with Paperboat.

## See also

- [Add a package](pb:paperboat/guides/packages/runtime-package)
- [Install JulixBase](install-julixbase.md)
