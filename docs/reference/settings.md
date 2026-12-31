# Settings

{menu}`File > Settings…` ({kbd}`Ctrl ,`) opens the settings. A change takes effect at once, in every open window, and there is nothing to save.

| Page | What it has |
| --- | --- |
| **General** | The theme, the size of everything in the window, and how other apps open |
| **Julix** | The Julia that runs your code |
| **Editor** | How a script looks, and how typing works |
| **Hub** | The hub that you work in |
| **Shortcuts** | Every key |

All Paperboat apps share what you choose on **General** and **Editor**: the theme that you set in Julix is also the theme of Malachite. The page **General** is explained in [Settings in every app](pb:paperboat/reference/settings). **Hub** is there only while a hub is open, and in the window of a [[concepts/shared-hubs|shared hub]] you see neither **Julix** nor **Hub**. What you choose there holds in all apps of the hub. It stays in your browser and changes nothing for the others.

## Editor

| Setting | Choices | At first |
| --- | --- | --- |
| **Theme** | Follow the app, Fleet, Paperboat, or one of your own | Fleet |
| **Font** | IBM Plex Mono, System mono, Serif | IBM Plex Mono |
| **Size** | 11, 12, 12.5, 13, 14, 15 or 16 px | 12.5 px |
| **Line height** | 20, 22, 24, 26 or 28 px | 20 px |
| **Keys** | Standard, Vim, Helix | Standard |
| **Tab size** | 2, 4 or 8 spaces | 4 |
| **Wrap lines** | On, off | Off |
| **Autocomplete** | On, off | On |
| **Close brackets** | On, off | On |
| **Lint** | On, off | On |
| **Preview tabs** | On, off | On |

**Theme** is about the colours of the code. The theme of the window is on **General**.

With the **Keys** of Vim or Helix, the mode and the `:` line show below the script, and `:w` saves. The keys that run your code stay the same.

**Lint** marks what Julia can't read, such as a missing bracket, while you type.

With **Preview tabs**, all scripts that you only look at share one tab in italics. Turn it off, and each of them opens in a tab that stays.

## Julix

This page shows what Julix works with:

| Row | What it shows |
| --- | --- |
| **Runtime** | The version of Julia, and what runs it |
| **Project** | Your folder. The files `Project.toml` and `Manifest.toml` in it say which packages your scripts use |

```reference settings
```

## Hub

| Row | What it does |
| --- | --- |
| **Name** | Says which hub is open. **Switch hub…** opens the list of your hubs |
| **Folder** | Says where the hub is. The files of a hub in the cloud are in a folder too, which the app of the cloud keeps up to date |
| **Close hub** | Goes back to the Start page. The hub and its files stay |

What belongs to the hub itself, such as its name and how long it keeps old versions, you set in the Launcher or in Malachite: [Change a hub's settings](pb:paperboat/guides/hubs/settings).

## In a terminal

`paperboat settings set` changes settings without a window. This gives the editor the keys of Vim and tabs of two spaces:

```sh
paperboat settings set '{"editor.keymap": "vim", "editor.tabSize": 2}'
```

It prints every setting that you have changed so far:

```text
{
  "editor.keymap": "vim",
  "editor.tabSize": 2,
  "moved.julix.toml": true,
  "rev": 2,
  "version": 1
}
```

`rev`, `version` and the line with `moved` belong to Paperboat. The Paperboat guide has the [name of each setting](pb:paperboat/reference/settings#editor).

## What the window remembers

The window also remembers how you left it: the panels that show and how wide they are, the open tabs, your breakpoints and watch expressions, and the last 200 lines that you typed in the REPL. The browser keeps this, so another browser starts without it.

## See also

- **Topics:** [[guides/organise/arrange-the-window|Arrange the window]], [[guides/write/edit-a-script|Edit a script]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [Settings in every app](pb:paperboat/reference/settings)
