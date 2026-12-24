// What people search Julix's commands by: other words for each (4 to 8, of at most 24 letters) and one sentence that
// says what it does. The commands the kit makes (File, Editor keys, Focus mode, screenshots) have the kit's words.
// test/searchWords.test.ts holds the words people typed in a study, each with the row it must find.
import type { Command } from "@paperboatlab/ui";

type Words = { description: string; alias: string[] };
const words = (description: string, ...alias: string[]): Words => ({ description, alias });

/** By a command's id. */
export const COMMAND_WORDS: Readonly<Record<string, Words>> = {
  "file.new": words("An empty script.", "create", "blank", "new file", "write code"),
  "file.signOut": words("Leaves the hub that is shared with you.", "log out", "leave", "sign off", "disconnect"),
  "edit.undo": words("Takes back the last change.", "back", "revert", "take back", "oops"),
  "edit.redo": words("Makes the change again that Undo took back.", "again", "forward", "repeat", "do over"),
  "edit.find": words(
    "Finds words in the open script and changes them.",
    "search",
    "substitute",
    "rename word",
    "look for",
  ),
  "view.files": words("Shows or hides the files at the left.", "file tree", "explorer", "sidebar", "browser"),
  "view.figure": words("The last plot.", "plot", "graph", "chart", "show plot", "plot pane", "figures"),
  "view.console": words(
    "One line of Julia at a time.",
    "console",
    "terminal",
    "command window",
    "command line",
    "prompt",
  ),
  "view.workspace": words(
    "Your variables and their values.",
    "variables",
    "values",
    "variable explorer",
    "environment",
  ),
  "view.board": words(
    "Several figures side by side.",
    "dashboard",
    "side by side",
    "subplot",
    "plot grid",
    "multiple plots",
    "layout",
  ),
  "view.clear-figure": words(
    "Empties the plot. The Board keeps its own.",
    "clear plot",
    "clf",
    "close plots",
    "delete plot",
    "reset graph",
  ),
  "view.theme.light": words("The light theme, in every app.", "theme", "light mode", "bright", "white"),
  "view.theme.dark": words("The dark theme, in every app.", "theme", "dark mode", "night mode", "black", "colors"),
  "view.theme.system": words("Light or dark, as the computer is.", "theme", "automatic theme", "default", "follow"),
  "kernel.run": words("Runs the whole file.", "execute script", "run file", "start", "play", "run all"),
  "kernel.cell": words(
    "Runs the part between two ## lines.",
    "run selection",
    "run section",
    "execute this part",
    "run block",
    "run line",
  ),
  "kernel.debug": words(
    "Runs until a breakpoint and waits there.",
    "debugger",
    "breakpoint",
    "step through",
    "pause at line",
    "inspect variables",
  ),
  "kernel.controls": words(
    "Shows the Run keys over the REPL, or hides them.",
    "run buttons",
    "toolbar",
    "player",
    "run menu",
  ),
  "kernel.interrupt": words(
    "Stops the running code. Your variables stay.",
    "stop",
    "cancel run",
    "kill script",
    "abort",
    "break",
    "ctrl c",
  ),
  "kernel.restart": words("Starts Julia again. All variables go.", "kernel", "reset", "clear variables", "reboot"),
  "kernel.runtimes": words(
    "The Julia versions your code runs in, and their packages.",
    "julia version",
    "containers",
    "podman",
    "engines",
  ),
  "files.makePackage": words(
    "One file with all of this, for someone else to install.",
    "share",
    "bundle",
    "zip",
    "distribute",
  ),
  "kernel.packages": words(
    "Adds, updates and removes packages.",
    "add package",
    "install",
    "pkg",
    "libraries",
    "dependencies",
  ),
  "help.docs": words(
    "What a Julia function or type does, from its own docs.",
    "help",
    "manual",
    "documentation",
    "tutorial",
  ),
  "help.shortcuts": words("Every key of this app, in a list.", "hotkeys", "keys", "key bindings", "shortcut list"),
  "help.manual": words(
    "Julix's own page: what it is, its code and its issues.",
    "source code",
    "report a bug",
    "problem",
    "readme",
  ),
  "help.about": words("The version, the license and the people.", "version", "license", "credits", "info"),
};

/** The commands with their words; the words a command came with go after them. */
export const withWords = (commands: Command[]): Command[] =>
  commands.map((c) => {
    const w = COMMAND_WORDS[c.id];
    return w ? { ...c, alias: [...w.alias, ...(c.alias ?? [])], description: w.description } : c;
  });
