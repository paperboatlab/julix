# Julix in a shared hub

When you share a [hub](pb:paperboat/concepts/hubs), others open it in their browser and work in it together with you. The window they see is Julix, but the files and Julia stay on your computer. What is different from working alone follows from this one fact.

![[diagrams/shared-hubs-1.diagram.svg]]

*There is one set of files and one Julia. The browsers show them and send what each person types.*

## One script for everybody

A script that Mei opens is the script in your folder, not a copy of it. What Mei types reaches your window and the file at once. So nobody has to save, send or bring together two versions, and you can both write in the same cell.

The scripts of the [packages](pb:paperboat/concepts/packages) that the hub brings along are an exception. Paperboat installs them on your computer, so only you can change them.

## Running code is up to you

A script that Mei runs is a program on your computer. It uses your processor and your memory, and it can read and change what your own scripts can. That is a bigger thing to allow than changing a text, so it needs your word: nobody runs code unless you share the hub with `--run-code`.

Without it, Julix is an editor for the others. The run controls say *Edit only*, the **REPL** says why, and the **Workspace**, the **Figure** panel, breakpoints and the debugger aren't there.

## One session for everybody

With `--run-code`, everybody who opens the hub's address shares one [[concepts/folder-and-session|session]]. If Mei's script sets `K = 5`, then `K` is 5 for the others too. That is what you want when you look at a result together: you see the same variables, the same figures, and whose run made them. Runs wait for each other, and a restart clears the variables of everybody, so Julix asks before one of you restarts Julia.

A shared session is in the way when two people try different things at the same time. Keep them apart in functions, whose variables nobody else sees:

```julia
function try_gain(K)
    τ = 14.2 / K        # this τ belongs to the function
    round(4 * τ; digits = 1)
end
try_gain(2)
```

```text
28.4
```

Your usual Julix window isn't part of the shared session. It shows every change in the scripts, but it runs a session of its own, as it does when you don't share. To be in the session of the others, open the address in your browser too.

## What stays when you stop sharing

| | After sharing ends |
| --- | --- |
| Scripts, files, Boards and what is pinned on them | stay in the hub |
| Variables | are gone, as after a restart |
| Figures and the list of runs | are gone |

The figures of a shared session are kept apart from those that you drew alone in the same hub. So put a figure that matters on a Board and pin it, save it as a file, or let the script `save` it.

## What only you can do

Adding a package, choosing the version of Julia and making a package change your computer and not the hub. The others see these entries in grey. Examples are on your computer too: a guest gets one as a copy in the hub, because everybody works in the files of the hub.

## See also

- **Topics:** [[guides/share/share-a-hub|Work in a shared hub]], [Share a hub](pb:paperboat/guides/hubs/share)
- **Concepts:** [[concepts/folder-and-session|The folder and its session]], [Live editing](pb:malachite/concepts/live-editing) in Malachite
