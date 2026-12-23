# Julix in a shared hub

A shared hub lets people edit its files in a browser. Julix differs from the desktop app in a few ways.

## What it is

Paperboat serves the hub on the host's computer, with sign-in. Everyone who signs in can edit every file of the hub. Running Julia needs the host's permission.

## Why it works this way

Julia code can do anything the host's user can, so running it is the host's decision. Editing is safe by comparison, so it is open to all who sign in.

## What it means in practice

- **One shared session.** Those who may run code share one Julia session and its variables. Restarting it, or stopping another person's run, asks first.
- **What guests leave** (figures, run records) is kept by the share, not among the host's files.
- **Examples are copied in.** Opening one copies it into a new folder of the hub, since everyone works in the hub's files.
- **Boards are shared.** Pinning and exporting need the desktop app.
- **Host only:** runtimes, packages and making a package.
- **Without permission** the Figure panel, Workspace and run keys are off and say why.

## See also

- [Work on a shared hub](../guides/share/share-a-hub.md)
- [Share a hub](pb:paperboat/guides/hubs/share)
