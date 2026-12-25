# Share results

Save figures and results as files, make a package of your scripts, and work together in a shared hub.

What a script makes lies in your folder as ordinary files, so the other apps and other people can use it. A figure saves as SVG or PNG for a report. Signals and tables save as a results file (`.pbr`), which keeps the numbers with their names and units: another script loads it back, and a flow in [Simplicial](pb:simplicial/index) can play its signals. When a script has grown into something others want to call, make a Julia package of it. And when two of you work on the same thing, share the hub: both write in the same script, and see the same values and figures.

![A note with one sentence and the figure of a tank's level.](../../shots/julix-share-note-light.webp)

*A figure from Julix in a Malachite note.*

## Topics

### Files and figures

```toctree hidden
[[guides/share/write-files]]
[[guides/share/save-results]]
[[guides/share/save-a-figure]]
[[guides/share/take-a-screenshot]]
```

- [[guides/share/write-files|Read and write files from a script]]: use CSV tables, settings in a text file, and MATLAB's files
- [[guides/share/save-results|Save results]]: keep signals with their times, names and units, for other scripts and for Simplicial
- [[guides/share/save-a-figure|Save a figure]]: write an SVG or a PNG for a report, by hand or from the script
- [[guides/share/take-a-screenshot|Take a screenshot]]: put numbers, arrows and boxes on a picture of the window

### Packages and people

```toctree hidden
[[guides/share/make-a-package]]
[[guides/share/share-a-hub]]
```

- [[guides/share/make-a-package|Make a package]]: load your own functions in every folder, and give them to others
- [[guides/share/share-a-hub|Work in a shared hub]]: write in the same scripts and use the same Julia session as others

## Functions

| Function | What it does |
| --- | --- |
| [[reference/functions/save-results\|save_results]] | Write series, runs or tables to a results file |
| [[reference/functions/load-results\|load_results]] | Read a results file |
| [[reference/functions/results-writer\|ResultsWriter]] | Write a results file while a run goes |

## Examples

| Example | What it shows |
| --- | --- |
| [[tutorials/simulate-and-save\|Simulate a station and keep the results]] | A results file with the signals of a run |
| [[tutorials/measured-signal\|Clean a measured signal]] | A cleaned signal saved for the other apps |

## Related information

- [[with-other-apps|Work with other apps]]: what each app does with your files
- [[concepts/shared-hubs|Julix in a shared hub]]: who may run code, and where it runs
- [[reference/formats|File formats]]: every file Julix reads and writes
