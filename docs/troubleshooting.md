# Troubleshooting

A symptom, its cause and the fix. Every message's own meaning is in [Messages](reference/messages.md).

## Julia does not start

**Cause:** no Julia runtime, `paperboatd` not running, no container engine, or a folder's packages that fail to install. **Fix:** read the notification, fix the cause and press **Retry**. See [Julia didn't start](reference/messages.md#julix.msg.julia-not-started). On a Mac, make podman's machine with `paperboat runtime machine init`, or start it.

## Julia waits for a first run

**Cause:** the folder is new on this computer, or its package files changed, or it loads code from a folder inside it. **Fix:** press {kbd}`F5` or type in the REPL. See [The folder and its session](concepts/folder-and-session.md).

## The first run takes minutes

**Cause:** Julia installs the folder's packages and compiles JulixPlot the first time. **Fix:** wait. Runs you start queue.

## A run does not stop

**Cause:** code that does not answer an interrupt. **Fix:** Julix restarts Julia after 3 seconds; the variables are lost.

## `using` cannot find a package

**Cause:** it is not installed. The session has no network, so `Pkg.add` in a script fails. **Fix:** [add it with Paperboat](guides/run/use-a-package.md).

## A package update does not take effect

**Cause:** Julia keeps the version it loaded. **Fix:** restart the session.

## The run key is greyed

**Cause:** the open file is not a `.jl` script, or it is not UTF-8 text. **Fix:** open a script.

## Nothing can be typed or saved

**Cause:** the folder is an example. **Fix:** [copy it](guides/organise/open-an-example.md).

## A window says the changes aren't saved

**Cause:** another Julix window opened another folder or hub; all windows share one. **Fix:** go back to your folder, or discard. See [Interface](reference/interface.md#another-folder-is-open).

## A figure does not save as SVG

**Cause:** only the newest figures of the running session can be drawn as SVG. **Fix:** run the script again, or save the PNG.

## A Board card is greyed

**Cause:** its variable or figure is not there. **Fix:** run the script.

## A folder outside your home folder is refused (Mac)

**Cause:** podman's machine does not share it. **Fix:** the message says how to share it.

## See also

- [Messages](reference/messages.md)
- [Paperboat's troubleshooting](pb:paperboat/troubleshooting)
