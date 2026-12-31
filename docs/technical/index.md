# Inside Julix

How Julix is built and how its guide is written, for people who work on either.

## The parts

Julix is a window in the browser and a small server that gives it your files. Neither of them runs Julia. The code runs in a session that belongs to Paperboat:

![[diagrams/index-1.diagram.svg]]

*What runs where. The window talks only to the server, and the server asks Paperboat's service `paperboatd` for Julia.*

| Part | What it does | Where |
| --- | --- | --- |
| Window | Draws the scripts, the panels and the figures | `client/`, in TypeScript with React |
| Server | Reads and writes the folder, and puts the runs in a queue | `server/`, in TypeScript on Node |
| Paperboat's service | Starts the Julia session in a container | `paperboatd`, in [Paperboat](https://github.com/paperboatlab/paperboat) |
| Julia session | Runs the code | Julia, with what `server/julia/` sends it |

The server listens on 127.0.0.1. On Linux it answers only the programs of the user it runs as and of root, and on macOS only those of that user: another user of the computer gets one sentence with the status 403.

The editor, the tree of files, the menus and the dialogs are the same in every app. They come from Paperboat's own library, [paperboat-ui](https://github.com/paperboatlab/paperboat-ui).

## What happens when you press F5

1. The window saves the script and sends the server its name.
2. The server puts the run into the queue and answers at once.
3. When its turn comes, the server sends the code to the Julia session. It puts empty lines before a cell, so that an error names the line that you see in the editor.
4. What the code prints and draws comes back while it runs. The server writes each figure into `.julix/figures`.
5. The window hears of each change, and shows the output, the values, and the figure.

Everything else goes the same way: the window asks, the server does the work, and the change comes back.

## Build it and change it

You need Node 22.18 or newer. Clone the [repository](https://github.com/paperboatlab/julix), and then:

```sh
npm ci
npm run build
bin/julix ~/my-folder
```

The last line prints an address to open in a browser. To run code, it also needs `paperboatd`, which comes with Paperboat.

Julix brings its guide along, so `npm run build` also writes it into `dist/docs`, which {kbd}`F1` opens. The build writes it with Malachite, which it downloads the first time. To use a Malachite that you have, set the variable `MALACHITE` to its folder. A build without a connection goes on with a warning, and its window says *This copy has no docs*.

[ARCHITECTURE.md](https://github.com/paperboatlab/julix/blob/main/ARCHITECTURE.md) in the repository is the map of the code: what every file is for, where to make the usual changes, and the rules that the code keeps. `npm run check` checks the form and the types of your change, and `npm test` runs the tests, as the checks on GitHub do.

## Write the guide

The folder `docs` of the repository is a hub. You can open it in Malachite, or change its Markdown files in any editor. [Write docs](pb:paperboat/develop/writing-docs) has what is the same for all guides, such as links, keys and pictures. These parts are special in Julix:

**The start page** is `getting-started.md`, as `docs/.paperboat/reader.toml` says. Its lists of pages are the contents of the guide, and the `index.md` of each folder lists the pages in it. A new page needs a line in one of these lists.

**Lists that come from the code.** The keys, the commands, the settings and the messages are drawn from `docs/export`, which `npm run docs:export` writes. Run it after you change a menu, a key, a panel or a message. The checks fail when it is out of date.

**The page behind F1.** Every panel, dialog and message has a help id. The page that explains one names it at its top, with the heading:

```yaml
---
help: ["julix.panel.figure#figure", "julix.panel.console#repl"]
---
```

{kbd}`F1` and **Learn more** then open that section. The names are in `client/help.ts` and `shared/messages.ts`.

**Pictures.** The folder `shots` has a file for each scene, and `shots/README.md` says how a picture is taken from it, once in light and once in dark.

### Check it

```sh
malachite hub site docs /tmp/julix-docs --check
node scripts/docs-offline.ts /tmp/julix-docs
```

The first line writes the guide as a website. It fails when a link or a picture leads nowhere, when a help id has no page, or when a picture has no dark version. The second line opens that website in Chrome without a network, and fails when a page needs something from another server, such as a font or a script. Set the variable `CHROME` to the program.

### Repair the guide of a released version

The website shows the guide of the latest version, from the branch `release`. To correct a mistake there, make a pull request to `release`, and another one to `main`. What describes something that isn't released yet belongs on `main` only. [Release branches](https://github.com/paperboatlab/paperboatlab.github.io#release-branches-docs-fixes-after-a-release) has the steps.

## See also

- **Reference:** [[reference/formats|File formats]], [[reference/functions/index|Functions]]
- **For developers:** [Develop for Paperboat](pb:paperboat/develop/index)
