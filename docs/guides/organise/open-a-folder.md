# Open a folder or a hub

Use this to choose where Julix works: a folder on this computer, or a hub.

## Steps

1. Choose {menu}`File > Open folder…` ({kbd}`Ctrl Shift O`), or **Open folder…** on the Start page.
2. Pick the folder.

## What you see when it worked

The window switches to the folder without a restart: **Files** lists it and its name is in the bar. Its Julia session belongs to it. Unsaved typing is asked about first.

> [!note] Picture: julix-open-a-folder-start
> **Shows:** the Start page.
> **State:** Julix with no folder open, after the folders `tank`, `cart-pole` and `plots` and the hub **Furuta Lab** were used.
> **Labels:** 1 Open folder…, 2 Open file…, 3 New script, 4 the recent list.
> **Crop:** the content of the Start page, without the empty space around it.
> **Alt:** The Start page with keys to open a folder or a file and to make a script, and the list of recent places.
> **Caption:** The Start page. 4 lists what you had open last.

## Variations

- **A hub:** press the hub's key in the bar, or choose {menu}`File > Connect to a hub…`. The Hubs window opens. A hub keeps the scripts with their history beside the notes and data. Needs Malachite.
- **A script:** {menu}`File > Open file…` ({kbd}`Ctrl O`). A script from outside the folder brings its folder along.
- **A recent one:** {menu}`File > Open recent`, or the Start page's list. Every Paperboat app shares it.
- **Back to Start:** {menu}`File > Close folder`.
- **In a terminal:** `paperboat app open julix ~/work`.
- **A second window:** all Julix windows share one folder or hub. A window with unsaved changes asks before it follows: see [Interface](../../reference/interface.md#another-folder-is-open).

The Start page, File menu and Hubs window are the same in every app: [Paperboat's window](pb:paperboat/reference/interface#start) and [Hubs](pb:paperboat/concepts/hubs).

## If it doesn't work

- **The File menu has no hub entry:** Malachite is not installed.
- **There is no system file dialog** (a browser): type the whole path instead.

## See also

- [The folder and its session](../../concepts/folder-and-session.md)
