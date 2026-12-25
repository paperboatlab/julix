# Work in a shared hub

A [hub](pb:paperboat/concepts/hubs) is the folder of a project, and you can share it from your computer: others open it in their browser. In Julix they write in the same scripts as you, at the same time. If you let them run code, everybody who opens the hub's address also works in one Julia session, with the same variables and figures.

## Share your hub

Sharing is done by Paperboat, in a terminal. This shares the hub in the folder `tank`:

```sh
paperboat share tank --run-code
```

The command gives you an address and a code for the others. [Share a hub](pb:paperboat/guides/hubs/share) has what it needs on your computer, and how somebody on another computer reaches the address.

> [!warning]
> With `--run-code`, everybody who signs in can run any code on your computer, as you. Leave it out, and they can read and write the hub's files but run nothing.

To compute together with the others, open the address in your browser too, and sign in with your own name. Your usual Julix window shows what they type, but it keeps a Julia session of its own.

## Open a hub that somebody shares

1. Open the address in your browser, type the code and your name, and press **Continue**. The hub opens in Malachite, the app for notes.
2. Click a script in **Files**. It opens in Julix, in a window like the one on your own computer.

{kbd}`Alt A` goes from one app of the hub to another. The theme and the other settings that you choose there are kept in your browser, and change nothing for the others.

> [!note] Picture: julix-share-a-hub-guest
> **Shows:** a script that two people have open in a shared hub.
> **State:** a hub `tank` with the script `tank.jl` of the page *Getting started with Julix*, shared with `--run-code`; Mei and Tomas signed in at the hub's address from two browsers, and `tank.jl` open in Julix in both; the picture is taken in Mei's browser after Tomas ran the script, with the cursor of Tomas at the end of the second cell. Nobody signed in before since the sharing began, because the disc of somebody who left stays.
> **Labels:** 1 the people in the hub, 2 the cursor of the other person, 3 who ran the script.
> **Crop:** the bar, the script and the REPL.
> **Alt:** Julix in a browser with a second person's cursor in the script.
> **Caption:** A script in a shared hub: the people who are in it (1), the other person's cursor (2), and who started the run (3).

## Work together

You see what the others type as they type it, and their cursors with their names. In the bar a disc stands for each of them. Click the discs to see who has which file open, and choose a person to go to their file.

Everybody can make, rename and move files, and change the hub's Boards. To bring a file from your computer into a hub that somebody else shares, drag it into **Files**. To get one out, right-click it and choose **Download**.

With permission to run code you share the Julia session. A variable that Mei's run sets is in your **Workspace** too, and the REPL says whose run it was. Runs wait for each other. Before you stop somebody else's run or restart Julia, Julix asks, because it takes something from the others.

| | With `--run-code` | Without |
| --- | --- | --- |
| Edit scripts and Boards, manage files | yes | yes |
| Run code, use the REPL, debug | yes | no |
| See variables and figures of the session | yes | no |
| Add packages, manage runtimes, make a package, look at a web page with **Open in browser** | only on the computer that shares | only on the computer that shares |

What you save, such as a figure or a Board's results, your browser downloads.

## Start from an example

The examples on the host's computer can be copied into the hub. Press {kbd}`Ctrl K`, choose **Open example:** with the name of one, type the name of a folder and press **Copy**. The copy opens in your window, and everybody can change it. You need no permission to run code for this.

## Leave

Choose {menu}`File > Sign out of shared hub`. If you typed something that isn't in the hub yet, the page stays and offers it with **Download copy**.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Julix is not shared. Update Julix to share it.* | The Julix on the host's computer can't be shared. The host updates it in the Launcher. |
| The run controls say *Edit only* | The hub was shared without `--run-code`. The REPL says *Running Julia needs host permission.* |
| *Could not copy* the example | The hub has a folder with this name. Type another one. |
| A line that you typed is gone | Another program on the host's computer, such as Git, saved an older text over the script. A copy of the text as it was is in the hub on that computer, in the folder `.paperboat/julix/recovery`. Its name says nothing, so take the newest file there. |
| *Disconnected* in the bar | The connection broke, or the host stopped sharing. You can go on typing, and Julix sends it as soon as the connection is back. **Download copy** beside it saves your text on your computer. |
| *Access ended. Sign in again to reopen Julix.* | The host stopped sharing and began again, or your sign-in is more than a week old. If the page offers **Download copy**, it has text that the hub doesn't have, so take that first. Then open the address again. |

## See also

- **Topics:** [Share a hub](pb:paperboat/guides/hubs/share), [[guides/organise/manage-files|Manage files]], [[guides/run/stop-or-restart|Stop a run or restart Julia]]
- **Concepts:** [[concepts/shared-hubs|Julix in a shared hub]]: where the code runs and what the others can see
