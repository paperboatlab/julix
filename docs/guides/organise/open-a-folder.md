# Open a folder or a hub

Julix works in one folder at a time. Your scripts read their data there and leave their results there, and the folder has a [[concepts/folder-and-session|Julia session of its own]]. A *hub* is such a folder too, with a name and a history that you can share.

## Open a folder

Choose {menu}`File > Open folder…` ({kbd}`Ctrl Shift O`), or **Open folder…** on the Start page, and pick the folder. **Files** lists what is in it, and its name stands at the left end of the bar.

![The Start page with buttons to open a folder or a file and to make a script, and the list of recent places.](../../shots/julix-open-a-folder-start-light.webp)

*The Start page shows when no folder is open. You open a folder (1) or a file (2), or make a script (3). The list (4) holds what you had open last. You can also drop a folder from your file manager on the page.*

Julia starts anew for each folder, so the variables you had in the folder before are gone. Its scripts, figures and Boards are there again when you come back to it.

## Open one script

{menu}`File > Open file…` ({kbd}`Ctrl O`) opens a single script. When the script lies somewhere else, Julix opens the folder around it as well, because a script often reads files that lie beside it. A script in a hub opens the hub.

## Open a hub

Choose {menu}`File > Connect to a hub…`. The **Hubs** window lists your hubs and makes new ones; [Open a hub](pb:paperboat/guides/hubs/open) in the Paperboat guide describes it. When you are in a hub already, the sign at the left end of the bar opens this window too.

Hubs come with Malachite, Paperboat's app for notes, so the scripts of a hub lie beside its notes and flows.

A folder that you make a hub keeps its Boards, the figures of earlier runs and its trash: Julix [[reference/formats#what-julix-keeps-in-a-folder|moves them]] to the hub the next time you open it.

## Go back to an earlier folder

{menu}`File > Open recent` and the Start page list the places you had open last, in Julix or in another Paperboat app. {menu}`File > Close folder` leaves the folder and brings you to the Start page.

From a terminal, name the app and the folder:

```sh
paperboat app open julix ~/work/tank
```

## Work on two folders at once

{menu}`File > Open folder…` changes the folder of the window you are in. To keep that one and open a second beside it, start Julix from a terminal with the other folder, as above. Each window has its own files, its own Julia and its own variables. An [[guides/organise/open-an-example|example]] opens in a window of its own too.

In a browser, two tabs with the same address show the same folder and the same variables. When you open another folder in one of them, the other follows. If it has changes that aren't saved yet, it asks first: **Go back to tank** opens the folder `tank` again, in both tabs, and saves the changes. **Discard changes** lets them go.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| There is no **Connect to a hub…** in the **File** menu | You have no hub yet: [make one](pb:paperboat/guides/hubs/create) in the Launcher. Or you use Julix in a browser, where the **Hubs** window can't open: choose **Open folder…** and type the path of the hub's folder. |
| Julix asks you to type a path | You use Julix in a browser, which can't show the system's dialog. Type the whole path. `~` stands for your home folder. |
| An entry of the recent list doesn't open | The folder was moved or its drive isn't there. The entry says why. |
| *tank isn't a hub*, or *can't read tank's settings* | The hub's folder is on a synced or network drive that hasn't loaded all of it yet. Julix doesn't open it as a plain folder. Wait for the drive, and open the hub again. If it stays, see [the message](../../reference/messages.md#julix.msg.not-a-hub). |

## See also

- **Topics:** [[guides/organise/manage-files|Manage files]], [[guides/share/share-a-hub|Work in a shared hub]]
- **Concepts:** [[concepts/folder-and-session|The folder and its session]], [Hubs](pb:paperboat/concepts/hubs)
