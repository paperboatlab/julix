# Work on a shared hub

Use this when others should edit your hub's scripts, and maybe run them, in a browser.

## Before you start

Sharing a hub is done with Paperboat: [Share a hub](pb:paperboat/guides/hubs/share). It needs Malachite and Simplicial installed.

## Steps

1. Run `paperboat share <hub folder>`. Add `--run-code` to let people run Julia.
2. Give them the address and the code the command shows. From another computer they first forward the share's port over SSH ([Share a hub](pb:paperboat/guides/hubs/share)).
3. They sign in with a name and choose Julix.

## What you see when it worked

Everyone edits the same scripts, and others' cursors show. People who may run code share one Julia session.

> [!note] Screenshot placeholder: julix-share-a-hub-guest
> **Shows:** Julix in a browser on a shared hub, with another person's cursor and the people in the bar.
> **State:** two browsers signed in to a shared hub with one script open in both.
> **Label:** 1 the people in the hub, 2 another person's cursor, 3 the status word.
> **Crop:** whole window 1440x900. Light and dark.

## Variations

- **Edit only:** without `--run-code`, the run keys are off, the run controls say *Edit only* and the REPL says *Running Julia needs host permission.*
- **Start from an example:** press {kbd}`Ctrl K`, choose **Open example:** and a name, give a folder name and press **Copy**. The example, one of those installed on the host's computer, is copied into that new folder of the hub and its script opens. This needs no `--run-code`.
- **What only the host can do:** manage runtimes, packages, and make a package.
- **Leave:** {menu}`File > Sign out of shared hub`.

## If it doesn't work

- **Julix is not shared:** update Julix.
- **Could not copy the example:** the folder is there already. Give another name.

## See also

- [Julix in a shared hub](../../concepts/shared-hubs.md)
