# Julix in a shared hub

Others open a [hub](pb:paperboat/concepts/hubs) that you share in their browser, and work in it together with you. Paperboat has two ways to do that. You [share the hub](pb:paperboat/guides/hubs/share) from your computer for a while, with a developer code, or you share it [with invitation links](pb:paperboat/guides/hubs/share-from-a-server), usually from a server, and each person comes in with a link of their own. Either way the window they see is Julix, but the files and Julia stay on the computer that shares: yours, or the server. What is different from working alone follows from this one fact.

![[diagrams/shared-hubs-1.diagram.svg]]

*There is one set of files and one Julia. The browsers show them and send what each person types.*

## One script for everybody

A script that Mei opens is the script in the hub, not a copy of it. What Mei types reaches the others and the file at once. So nobody has to save, send or bring together two versions, and you can both write in the same cell.

The scripts of the [packages](pb:paperboat/concepts/packages) that the hub brings along are an exception. Paperboat installs them on the computer that shares, so only somebody who works at that computer can change them.

## Running code is up to you

A script that Mei runs is a program on the computer that shares the hub. It uses that computer's processor and memory, and it can read and change what your own scripts there can. That is a bigger thing to allow than changing a text, so it needs your word. How you give it depends on how you share:

| The hub is | Who of those who come in may run code |
| --- | --- |
| Shared with a developer code | Everybody |
| Shared with invitation links | Each person for whom you choose **Edit and run code** |

With links you make that choice in the Launcher, and you can change it while the person is in: see [Invite people and say what they may do](pb:paperboat/guides/hubs/invite). Their open Julix window follows at once, and what they had typed stays. A run of theirs that is going stops, and one that is still waiting ends. The same happens to their runs when they sign out or you take them out of the hub.

For the people who come in, Julia runs in a container and never without one, also where your own window uses the Julia that is installed on the computer. [[concepts/folder-and-session#what-the-session-can-reach|What the session can reach]] says what that container keeps apart. So the computer that shares needs Podman or Docker.

Somebody who may not run code has Julix as an editor. The run controls say *Edit only*, the **REPL** says why, and the **Workspace**, the **Figure** panel, breakpoints and the debugger aren't there.

## One session for everybody

Everybody who may run code shares one [[concepts/folder-and-session|session]]. If Mei's script sets `K = 5`, then `K` is 5 for the others too. That is what you want when you look at a result together: you see the same variables, the same figures, and whose run made them. Runs wait for each other, and a restart clears the variables of everybody, so Julix asks before one of you restarts Julia.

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

When you share with a developer code, your usual Julix window works in the same live scripts as the browsers: you and the others see each other type. It isn't part of the shared session, though. Its runs are your own, as when you don't share. To be in the session of the others, open the address in your browser too. On a server you come in with a link like everybody else, and are in their session.

## What stays when you stop sharing

| | After sharing ends |
| --- | --- |
| Scripts, files, Boards and what is pinned on them | stay in the hub |
| Variables | are gone, as after a restart |
| Figures and the list of runs | are gone |

The figures of a shared session are kept apart from those that you drew alone in the same hub. So put a figure that matters on a Board and pin it, save it as a file, or let the script `save` it.

## What stays with the computer that shares

Adding a package, choosing the version of Julia and making a package change a computer and not the hub. In the window of a shared hub their menu entries are grey for everybody, also for the host who has come in by a link: they are done on the computer that shares. One thing that host does from their own window: installing a package that a script names. Examples are on that computer too: somebody in the shared hub gets one as a copy in the hub, because everybody works in the files of the hub.

## See also

- **Topics:** [[guides/share/share-a-hub|Work in a shared hub]], [Share a hub](pb:paperboat/guides/hubs/share), [Share a hub from a server](pb:paperboat/guides/hubs/share-from-a-server)
- **Concepts:** [[concepts/folder-and-session|The folder and its session]], [Live editing](pb:malachite/concepts/live-editing) in Malachite
