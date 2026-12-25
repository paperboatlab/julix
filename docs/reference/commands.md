# Commands

Every command of Julix, as its menus have them. {kbd}`Ctrl K` searches them too, also by other words: type *stop*, and it offers **Interrupt**. A command that can't run now is grey, and says what is missing.

```reference commands
```

**Julia packages…** is always grey. Packages belong to all your folders, so you add them in the Launcher: [[guides/run/use-a-package|Use a Julia package]].

## In every Paperboat app

These commands are in Julix's menus too, and they do the same in every app.

| Command | Keys | What it does |
| --- | --- | --- |
| **File › New script** | {kbd}`Ctrl N` | Makes an empty script |
| **File › Open file…** | {kbd}`Ctrl O` | Opens a script, with the folder around it |
| **File › Open folder…** | {kbd}`Ctrl Shift O` | Opens a folder with everything in it |
| **File › Open recent** | | Opens what you had open before |
| **File › Connect to a hub…** | | Opens one of your hubs. The entry is there when you have a hub, and not in a browser |
| **File › Save** | {kbd}`Ctrl S` | Writes the script to its file |
| **File › Save as…** | {kbd}`Ctrl Shift S` | Saves a copy, and goes on in it |
| **File › Close file** | {kbd}`Ctrl W` | Closes the script |
| **File › Close folder** | | Goes back to the Start page |
| **File › Settings…** | {kbd}`Ctrl ,` | Opens the [[reference/settings\|settings]] |
| **Edit › Editor keys** | | Standard keys, or those of Vim or Helix |
| **View › Show files** | {kbd}`Ctrl Shift E` | Puts the keyboard into **Files** |
| **View › Switch app…** | {kbd}`Alt A` | Goes to another app on the same folder |
| **View › Focus mode** | {kbd}`Ctrl Shift F` | Folds all panels away, and brings them back |
| **View › Screenshot and annotate…** | | Takes a picture of the window to draw on |
| **View › Screenshot the window to the clipboard** | | Copies a picture of the window |
| **View › Retake the last screenshot** | | Takes it again, with your marks |
| **Help › Search…** | {kbd}`Ctrl K` | Opens the search |

In a hub, **Close folder** is called **Close hub**. In a hub that someone shares with you it is grey, and **Sign out of shared hub** at the end of the menu takes its place.

## Only in the search

| Command | What it does |
| --- | --- |
| **Keep open** | Keeps the tab of a file that you only looked at |
| **Open example:** and its name | Opens an example of Julix or of your packages |

## In a terminal

The command `paperboat` starts and stops Julix without a window. These lines copy an example into a new folder `tries` and open the copy:

```sh
mkdir tries
paperboat example copy julix/02-notebook --to tries
paperboat app open julix tries/02-notebook
```

```text
/home/mei/tries/02-notebook
started julix-30473 on /home/mei/tries/02-notebook · http://127.0.0.1:30473/
```

These are the commands you need most for Julix:

| Command | What it does |
| --- | --- |
| `paperboat app install julix` | Installs Julix and the Julia it runs on |
| `paperboat app update julix` | Installs its newest version |
| `paperboat app open julix` | Opens Julix on the folder you are in |
| `paperboat app stop julix` | Stops Julix and its sessions |
| `paperboat example list --app julix` | Lists the examples |

The Paperboat guide has [every command](pb:paperboat/reference/commands), with its options.

## See also

- **Topics:** [[guides/run/run-code|Run a script, a cell or a line]], [[guides/organise/open-an-example|Open an example]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [Commands of `paperboat`](pb:paperboat/reference/commands)
