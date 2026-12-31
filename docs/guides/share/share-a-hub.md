---
help: ["julix.dialog.access-ended#when-your-access-ends"]
---

# Work in a shared hub

A [hub](pb:paperboat/concepts/hubs) is the folder of a project, and you can share it: others open it in their browser. In Julix they write in the same scripts as you, at the same time. Those who may run code also work in one Julia session, with the same variables and figures.

## Share your hub

Sharing is done by Paperboat, in a terminal, in one of two ways.

**With a developer code, for a while.** This shares the hub in the folder `tank` from your computer:

```sh
paperboat share tank --run-code
```

The command gives you an address and a code for the others, and everybody who signs in may run code. [Share a hub](pb:paperboat/guides/hubs/share) has what it needs on your computer, and how somebody on another computer reaches the address.

**With invitation links.** The same command without `--run-code` shares the hub by links, usually from a server that stays on. It asks [who can reach the hub](pb:paperboat/guides/hubs/share-from-a-server#who-can-reach-the-hub). Each person comes in with a link from you, and for each one you choose **Edit** or **Edit and run code**, also while they are in. See [Share a hub from a server](pb:paperboat/guides/hubs/share-from-a-server) and [Invite people and say what they may do](pb:paperboat/guides/hubs/invite).

> [!warning]
> Somebody who may run code can run any code on the computer that shares, as your user. Allow it only to people you trust with that computer. Somebody who may not can read and write the hub's files but run nothing.

While you share with a developer code, your own Julix window is live too: you and the others see each other type, with their cursors. Its Julia session stays your own. To compute together with them, open the address in your browser as well, and sign in with your own name.

## Open a hub that somebody shares

1. Get into the hub in your browser:
   - With a developer code, open the address, type the code and your name, and press **Continue**.
   - With a link, open it, type your name and press **Join**. [Join a hub with a link](pb:paperboat/guides/hubs/join) says more.
2. [The hub's page](pb:paperboat/guides/hubs/join#the-hubs-page) opens, with a card for each app. Press **Open** on the card of Julix, and click a script in **Files**. The window is like the one on your own computer.

{kbd}`Alt A` goes from one app of the hub to another. A theme, size or editor setting that you choose holds in all of them. It is kept in your browser and changes nothing for the others. A click on the hub's name in the bar opens the **Hub** window, and **Open hub page** there leads back to the hub's page.

![Julix in a browser with a second person's cursor in the script.](../../shots/julix-share-a-hub-guest-light.webp)

*A script in a shared hub: the people who are in it (1), the other person's cursor (2), and who started the run (3).*

## Work together

You see what the others type as they type it, and their cursors. A cursor shows its name for a few seconds after it moves. In the bar a disc stands for each of them. Click the discs to see who has which file open, and choose a person to go to their file.

Everybody can make, rename and move files, and change the hub's Boards. To bring files or folders from your computer into the hub, drag them onto a folder in **Files**, as in [[guides/organise/manage-files#add-files-from-your-computer|your own folder]]. To get a file out, right-click it and choose **Download**. **Files** shows at once what is made, renamed or deleted, by a run, by one of the others or by another program.

With permission to run code you share the Julia session. A variable that Mei's run sets is in your **Workspace** too, and the REPL says whose run it was. Runs wait for each other. Before you stop somebody else's run or restart Julia, Julix asks, because it takes something from the others.

You can [[guides/run/debug-a-script|debug a script]] too. Your breakpoints are your own. The session is everybody's, so while your debug run waits at a line, the runs of the others wait as well.

When you came in with a link, the host can change what you may do while you are in. Your window follows at once: the run controls, the REPL and the **Workspace** go or come back, and what you had typed stays.

A run is yours for as long as you are in the hub and may run code. When you sign out, the host takes you out, or your right to run code ends, your run that is going stops, as with **Stop**. One that is still waiting ends, and the REPL says *Run cancelled or permission withdrawn*. Closing the window leaves your run going.

| | May run code | May only edit |
| --- | --- | --- |
| Edit scripts and Boards, manage files | yes | yes |
| Run code, use the REPL | yes | no |
| See variables and figures of the session | yes | no |
| Set breakpoints and debug | yes | no |
| Add packages, manage runtimes, make a package, look at a web page with **Open in browser** | only on the computer that shares | only on the computer that shares |

The host of a hub that is shared with links has one thing more in their own browser: **Install** in the line above a script that [[guides/run/use-a-package|names a package the computer doesn't have]]. A guest reads there that the host has to install it, and has no button.

A figure you save, your browser downloads. **Save board as…** on a Board asks for a name and puts the results file into the hub. With permission to run code, a click on a results file in **Files** loads it into the shared session: [[guides/see-results/look-at-a-results-file|Look at a results file]].

## Start from an example

The examples on the computer that shares can be copied into the hub. Press {kbd}`Ctrl K`, choose **Open example:** with the name of one, type the name of a folder and press **Copy**. The copy opens in your window, and everybody can change it. You need no permission to run code for this.

## Leave

Choose {menu}`File > Sign out of shared hub`. A run that you started stops. If you came with a link, signing out also takes you out of the hub, and the page that follows says how you come in again. If you typed something that isn't in the hub yet, the page stays and offers it with **Download copy**. When you close the tab at such a moment, your browser asks first.

## When your access ends

The host can take you out of the hub, and your sign-in can end: with a developer code it lasts a week, with a link it ends when the host stops sharing, and you can also sign out in another tab. The script stays on the screen, and a window over it says **Taken out of this hub** or **Access ended**. Press **Close** to read the script and copy from it. You can't change it or run anything, and the bar says *Taken out* or *Access ended*. If you typed something that the hub doesn't have, **Download copy**, in the window and in the bar, saves it on your computer.

After a sign-in that ended, press **Sign in, in a new tab**, sign in there and load this page again. Somebody who was taken out needs a new invitation.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Julix is not shared. Update Julix to share it.* | The Julix on the computer that shares can't be shared. The host updates it there. |
| The run controls say *Edit only* | You may not run code. The REPL says *The host hasn't let you run code in this hub. Ask the host to allow it.* The host allows it under **People** in the Launcher, and your window follows. |
| *… can't run here, as there is no podman: install podman (podman.io)* | In a shared hub Julia runs only in a container, and none can run on the computer that shares. The host installs Podman there ([on Linux](pb:paperboat/guides/install/linux), [on a Mac](pb:paperboat/guides/install/macos)). Then press **Retry**. |
| *Could not copy* the example | The hub has a folder with this name. Type another one. |
| A line above a script says that a package *isn't installed. The host has to install it.* | The computer that shares lacks a package that the script names, and a guest has no button for it. With invitation links, the host presses **Install** from their own browser. With a developer code, [[guides/run/use-a-package\|add the package]] on the computer that shares. |
| A line that you typed is gone | Another program on the computer that shares, such as Git, saved an older text over the script. A copy of the text as it was is in the hub on that computer, in the folder `.paperboat/julix/recovery`. Its name says nothing, so take the newest file there. |
| *Disconnected* in the bar | The connection broke, or a share with a developer code was stopped. You can go on typing, and Julix sends it as soon as the connection is back. **Download copy** beside it saves your text on your computer. |
| A window says **Taken out of this hub** | The host removed you, and the window says who. If it offers **Download copy**, it has text that the hub doesn't have, so take that first. To come back, ask for a new invitation. |
| A window says **Access ended** | With a developer code, your sign-in is more than a week old. With a link, the host stopped sharing. If it offers **Download copy**, it has text that the hub doesn't have, so take that first. Then sign in again with **Sign in, in a new tab**, and load this page again: it brings Julix back, or says why you can't come in. |

## See also

- **Topics:** [Share a hub](pb:paperboat/guides/hubs/share), [Join a hub with a link](pb:paperboat/guides/hubs/join), [[guides/organise/manage-files|Manage files]], [[guides/run/stop-or-restart|Stop a run or restart Julia]]
- **Concepts:** [[concepts/shared-hubs|Julix in a shared hub]]: where the code runs and what the others can see
