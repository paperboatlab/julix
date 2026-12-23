# Settings

{menu}`File > Settings…` ({kbd}`Ctrl ,`) has the pages **General**, **Julix**, **Editor**, **Hub** (in a hub) and **Shortcuts**. A change applies at once. Settings every app shares are in [Paperboat's docs](pb:paperboat/reference/settings).

```reference settings
```

## Julix

The **Julix** page shows what Julix runs on. Nothing on it changes.

| Name | Values | Meaning |
| --- | --- | --- |
| **Runtime** | Julia and its version, and the backend | Paperboat's Julia runtime for the folder. |
| **Project** | a folder | The folder, which is the Julia project. |

## Hub

Shown in a hub.

| Name | Values | Meaning |
| --- | --- | --- |
| **Name** | the hub's name, **Switch hub…** | Which hub. |
| **Folder** | a path, or the cloud | Where the hub is. |
| **Close hub** | key | Back to the Start page; the hub stays. |

The hub's own settings are set in Malachite.

## Where they are kept

Settings are kept in `settings.json` in Paperboat's folder with every app's. Which panels show, the Figure's width, breakpoints, watch expressions and REPL history are kept in the browser.

## See also

- [Shortcuts](shortcuts.md)
