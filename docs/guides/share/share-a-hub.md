# Work in a shared hub

A [hub](pb:paperboat/concepts/hubs) is the folder of a project, and you can share it: others open it in their browser. In Julix they write in the same scripts as you, at the same time. Those who may run code also work in one Julia session, with the same variables and figures.

## Share your hub

Sharing is done by Paperboat, in a terminal, in one of two ways.

**From your computer, for a while.** This shares the hub in the folder `tank` with a developer code:

```sh
paperboat share tank --run-code
```

The command gives you an address and a code for the others. With `--run-code`, everybody who signs in may run code; without it, none of them may. [Share a hub](pb:paperboat/guides/hubs/share) has what it needs on your computer, and how somebody on another computer reaches the address.

**From a server that stays on.** Each person comes in with a link from you, and for each one you choose **Edit** or **Edit and run code**, also while they are in. See [Share a hub from a server](pb:paperboat/guides/hubs/share-from-a-server) and [Invite people and say what they may do](pb:paperboat/guides/hubs/invite).

> [!warning]
> Somebody who may run code can run any code on the computer that shares, as your user. Allow it only to people you trust with that computer. Somebody who may not can read and write the hub's files but run nothing.

When you share from your computer and want to compute together with the others, open the address in your browser too, and sign in with your own name. Your usual Julix window shows what they type, but it keeps a Julia session of its own.

## Open a hub that somebody shares

1. Get into the hub in your browser:
   - With a developer code, open the address, type the code and your name, and press **Continue**.
   - With a link, open it, type your name and press **Join**. [Join a hub with a link](pb:paperboat/guides/hubs/join) says more.
2. The hub opens in Malachite, the app for notes. Click a script in **Files**. It opens in Julix, in a window like the one on your own computer.

{kbd}`Alt A` goes from one app of the hub to another. The theme and the other settings that you choose there are kept in your browser, and change nothing for the others.

![Julix in a browser with a second person's cursor in the script.](../../shots/julix-share-a-hub-guest-light.webp)

*A script in a shared hub: the people who are in it (1), the other person's cursor (2), and who started the run (3).*

## Work together

You see what the others type as they type it, and their cursors. A cursor shows its name for a few seconds after it moves. In the bar a disc stands for each of them. Click the discs to see who has which file open, and choose a person to go to their file.

Everybody can make, rename and move files, and change the hub's Boards. To bring a file from your computer into a hub that somebody else shares, drag it into **Files**. To get one out, right-click it and choose **Download**.

With permission to run code you share the Julia session. A variable that Mei's run sets is in your **Workspace** too, and the REPL says whose run it was. Runs wait for each other. Before you stop somebody else's run or restart Julia, Julix asks, because it takes something from the others.

You can [[guides/run/debug-a-script|debug a script]] too. Your breakpoints are your own. The session is everybody's, so while your debug run waits at a line, the runs of the others wait as well.

On a server, the host can change what you may do while you are in. Your window follows by itself within a few seconds: the run controls, the REPL and the **Workspace** go or come back, and what you had typed stays. A run of yours that has started finishes. One that is still waiting ends, and the REPL says *Run cancelled or permission withdrawn*.

| | May run code | May only edit |
| --- | --- | --- |
| Edit scripts and Boards, manage files | yes | yes |
| Run code, use the REPL | yes | no |
| See variables and figures of the session | yes | no |
| Set breakpoints and debug | yes | no |
| Add packages, manage runtimes, make a package, look at a web page with **Open in browser** | only on the computer that shares | only on the computer that shares |

A figure you save, your browser downloads. **Save board as…** on a Board asks for a name and puts the results file into the hub. With permission to run code, a click on a results file in **Files** loads it into the shared session: [[guides/see-results/look-at-a-results-file|Look at a results file]].

## Start from an example

The examples on the computer that shares can be copied into the hub. Press {kbd}`Ctrl K`, choose **Open example:** with the name of one, type the name of a folder and press **Copy**. The copy opens in your window, and everybody can change it. You need no permission to run code for this.

## Leave

Choose {menu}`File > Sign out of shared hub`. If you came with a link, that takes you out of the hub, and the page that follows says how you come in again. If you typed something that isn't in the hub yet, the page stays and offers it with **Download copy**. When you close the tab at such a moment, your browser asks first.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Julix is not shared. Update Julix to share it.* | The Julix on the computer that shares can't be shared. The host updates it there. |
| The run controls say *Edit only* | You may not run code. The REPL says *The host hasn't let you run code in this hub. Ask the host to allow it.* On a server the host allows it under **People** in the Launcher, and your window follows. With a developer code, the host starts the share again with `--run-code`, and you sign in again. |
| *Shared Julia needs a read-only Podman workspace.* | In a shared hub Julia runs only in a container, and none can run on the computer that shares. The host installs Podman there ([on Linux](pb:paperboat/guides/install/linux), [on a Mac](pb:paperboat/guides/install/macos)). Then press **Retry**. |
| *Could not copy* the example | The hub has a folder with this name. Type another one. |
| **Install** is grey in the line above a script, with *Only the host can install packages.* | Nobody installs from the window of a shared hub, not even the host of a hub on a server. [[guides/run/use-a-package\|Add the package]] on the computer that shares. |
| A line that you typed is gone | Another program on the computer that shares, such as Git, saved an older text over the script. A copy of the text as it was is in the hub on that computer, in the folder `.paperboat/julix/recovery`. Its name says nothing, so take the newest file there. |
| *Disconnected* in the bar | The connection broke, or a share with a developer code was stopped. You can go on typing, and Julix sends it as soon as the connection is back. **Download copy** beside it saves your text on your computer. |
| *Access ended. Sign in again to reopen Julix.* | With a developer code, the hub was shared again with `--run-code` added or left out, or your sign-in is more than a week old. On a server, the host stopped sharing or took you out. If the page offers **Download copy**, it has text that the hub doesn't have, so take that first. Then load the page again: it brings Julix back, asks you to sign in, or says why you can't come in. |

## See also

- **Topics:** [Share a hub](pb:paperboat/guides/hubs/share), [Join a hub with a link](pb:paperboat/guides/hubs/join), [[guides/organise/manage-files|Manage files]], [[guides/run/stop-or-restart|Stop a run or restart Julia]]
- **Concepts:** [[concepts/shared-hubs|Julix in a shared hub]]: where the code runs and what the others can see
