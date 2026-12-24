# Work in a shared hub

A [hub](pb:paperboat/concepts/hubs) is the folder of a project, and you can share it from your computer: others open it in their browser. In Julix they write in the same scripts as you, at the same time. If you let them run code, all of you also work in one Julia session, with the same variables and figures.

## Share your hub

Sharing is done by Paperboat, in a terminal. This shares the hub in the folder `tank`:

```sh
paperboat share tank --run-code
```

The command gives you an address and a code for the others. [Share a hub](pb:paperboat/guides/hubs/share) has what it needs on your computer, and how somebody on another computer reaches the address.

> [!warning]
> With `--run-code`, everybody who signs in can run any code on your computer, as you. Leave it out, and they can read and write the hub's files but run nothing.

## Open a hub that somebody shares

Open the address, type the code and your name, and choose **Julix**. The window is the one you know from your own computer, with the hub's files in **Files**.

> [!note] Picture: julix-share-a-hub-guest
> **Shows:** a script that two people have open in a shared hub.
> **State:** a hub `tank` with the script `tank.jl` of the page *Getting started with Julix*, shared with `--run-code`; Mei signed in from a second browser and `tank.jl` open in both; the picture is taken in Mei's browser after the host ran the script, with the host's cursor in the second cell.
> **Labels:** 1 the people in the hub, 2 the cursor of the other person, 3 who ran the script.
> **Crop:** the bar, the script and the REPL.
> **Alt:** Julix in a browser with a second person's cursor in the script.
> **Caption:** A script in a shared hub: the people who are in it (1), the other person's cursor (2), and who started the run (3).

## Work together

You see what the others type as they type it, and their cursors. Everybody can also make, rename and move files, bring in files from their own computer, and change the hub's Boards.

With permission to run code you share the Julia session. A variable that Mei's run sets is in your **Workspace** too, and the REPL says whose run it was. Runs wait for each other. Before you stop somebody else's run or restart Julia, Julix asks, because it takes something from the others.

| | With `--run-code` | Without |
| --- | --- | --- |
| Edit scripts and Boards, manage files | yes | yes |
| Run code, use the REPL, debug | yes | no |
| See variables and figures of the session | yes | no |
| Add packages, manage runtimes, make a package | only on the computer that shares | only on the computer that shares |

What you save, such as a figure or a Board's results, your browser downloads.

## Start from an example

The examples on the host's computer can be copied into the hub. Press {kbd}`Ctrl K`, choose **Open example:** with the name of one, type the name of a folder and press **Copy**. The copy opens for everybody to change, and you need no permission to run code for it.

## Leave

Choose {menu}`File > Sign out of shared hub`. If a script has text that isn't saved yet, Julix asks first.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Julix is not shared. Update Julix to share it.* | The Julix on the host's computer can't be shared. The host updates it in the Launcher. |
| The run controls say *Edit only* | The hub was shared without `--run-code`. The REPL says *Running Julia needs host permission.* |
| *Could not copy* the example | The hub has a folder with this name. Type another one. |
| *Access ended. Sign in again to reopen Julix.* | The host stopped sharing, or your sign-in is more than a week old. Open the address again. |

## See also

- **Topics:** [Share a hub](pb:paperboat/guides/hubs/share), [[guides/organise/manage-files|Manage files]], [[guides/run/stop-or-restart|Stop a run or restart Julia]]
- **Concepts:** [[concepts/shared-hubs|Julix in a shared hub]]: where the code runs and what the others can see
