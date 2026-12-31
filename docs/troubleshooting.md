# Troubleshooting

What goes wrong most often in Julix, and what to do. When Julix shows a message, press **Learn more** on it, or look for its words in [[reference/messages|Messages]].

## Julia and runs

| Problem | Cause and fix |
| --- | --- |
| *Julia didn't start* | The notification says why. Often Podman or Docker, which run Julia in a container, isn't installed or doesn't work. Put that right, and press **Retry**. [The message](reference/messages.md#julix.msg.julia-not-started) has the other causes. |
| On a Mac, nothing is there that runs Julia | Podman needs a virtual machine. Press **Make the machine** on the notification, or run `paperboat runtime machine init` in a terminal. It is a download of 936 MB, once. |
| Julia doesn't start when you open a folder | In a folder that is new on this computer, or whose package files have changed, it waits for your first run. Press {kbd}`F5`. [[concepts/folder-and-session#when-julia-starts\|When Julia starts]] says why. |
| The first run takes minutes | Julia installs the packages of the folder and compiles them. This happens once. Your run begins by itself when Julia is ready. |
| A run doesn't end | Press **Interrupt** in the run controls. When Julia doesn't answer within three seconds, Julix restarts it, and your variables are gone. |
| **Run** is grey | The open file isn't a `.jl` script. |
| The result isn't what the script says | A variable of an earlier run is still there. [[guides/run/stop-or-restart\|Restart Julia]], or begin the script with [[reference/functions/clear-clc\|clear()]]. |
| A script can't find a file | Its path starts in the folder of the script. A file outside the open folder can't be reached at all: copy it into the folder, or open the folder above. |

## Packages

| Problem | Cause and fix |
| --- | --- |
| *Package … not found in current path* | The package isn't installed. Press **Install** in the line above the script, or [[guides/run/use-a-package\|add it with Paperboat]]. `Pkg.add` in a script can't help, because the session has no network. |
| A package is missing, and no line above the script says so | Julix couldn't ask about it yet. It looks again by itself after a while: [[guides/run/use-a-package#when-the-line-comes\|When the line comes]]. |
| The line about missing packages has no **Install** button | You are a guest in a [[concepts/shared-hubs\|shared hub]], where the host installs. Or the window is too low to show its rows: make it taller. |
| *`simulate` not defined*, or *`Series` not defined* | These functions are in the package JulixBase. Begin the script with `using JulixBase`. |
| *JulixBase isn't installed* | It comes with Julix, and there was no connection when Julix was installed. Run `paperboat package doctor --fix` in a terminal while you are online: [[guides/run/use-a-package#after-an-install-without-a-connection\|After an install without a connection]]. |
| A package is still the old one after an update | Julia keeps what it has loaded. [[guides/run/stop-or-restart\|Restart Julia]]. |

## Scripts and files

| Problem | Cause and fix |
| --- | --- |
| You can't type in a script | The folder is an example, which can't be changed. Press **Copy to a folder…** in the line above the script: [[guides/organise/open-an-example\|Open an example]]. |
| *Couldn't save tank.jl* | The folder was moved, the disk is full, or you may not write there. What you typed is still in the editor, and Julix tries again after your next pause. |
| *Couldn't save tank.jl*, *no answer from Julix yet* | The disk or the network drive doesn't answer. What you typed stays in the editor, and a message says when the file is saved. Keep the window open until then. |
| The window says that your changes aren't saved | Julix is open twice at the same address, and the other window or tab opened a different folder. [[reference/interface#another-folder-is-open\|Go back to yours]], or discard the changes. |
| *… isn't UTF-8 text* | Julix edits UTF-8 text only. Save the file as UTF-8 in the program that made it. |
| A file isn't in **Files** | Names that begin with a dot aren't shown. |
| On a Mac, a folder is refused | Podman's virtual machine sees your home folder only. Keep your work there. |

## Figures and Boards

| Problem | Cause and fix |
| --- | --- |
| No figure appears | A run shows the figure in its last line. For any other, call `display(fig)`: [[concepts/figures#when-a-figure-appears\|When a figure appears]]. |
| A figure saves as PNG only | The session keeps the newest figures to draw them as SVG. Run the script again. |
| A card on a Board is grey | Its variable or its figure isn't there, for example after a restart. Run the script, and the card fills again. |

## If nothing helps

1. Restart Julia with {menu}`Kernel > Restart the Julia session`. When the window itself doesn't react, start Julix again from the Launcher. Your files stay as they are.
2. Look at what Julix wrote while it ran. In a terminal, `paperboat session list` names the sessions. `paperboat session logs julix-30473` shows the log of the one with that name, until you press {kbd}`Ctrl C`.
3. For a report, choose {menu}`Help > About Julix` and press **Copy version info**. The link **report an issue** in the same window leads to the place where we read it.

## See also

- **Topics:** [[guides/run/stop-or-restart|Stop a run or restart Julia]], [[guides/run/use-a-package|Use a Julia package]]
- **Reference:** [[reference/messages|Messages]], [System requirements](pb:paperboat/reference/requirements), [Troubleshooting for all of Paperboat](pb:paperboat/troubleshooting)
