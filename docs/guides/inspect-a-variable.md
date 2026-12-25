# Look at and change a variable

See what a variable holds, as numbers or as a plot, and change it in the session.

1. Open the **Workspace**'s **Variables** tab. {kbd}`Ctrl Alt B` shows the **Workspace** when it is hidden.
2. Click the variable's row.

The row opens: its value, **Open…** and **Copy value**, and for a real vector a line plot by index, for a matrix a heatmap. The list shows every variable of the session with its type and a short value, and follows every run.

![The Workspace's Variables tab, the vector h open to its plot by index, with Open… and Copy value.](../shots/julix-inspect-a-variable-open-light.webp)

## A results file

Click a results file (`.pbr`) in **Files**: it is loaded as a variable named after it, as if you had typed `motor_step = load_results("runs/motor-step.pbr")` in the Console. While Julia isn't running yet, Julix asks first: click **Load as a variable**.

Under the variable are the file's signals, each with its size, its unit and a small curve. Click one to see its plot. The list follows the file: a run that is still being written grows, and an edit made in another app shows. The variable itself keeps what it was loaded with; click the file again to load it anew.

## Variations

- **Find one:** type part of its name in **Filter variables**, or press {kbd}`Ctrl K` and type it: variables are listed there too.
- **Change it:** double-click the row, or click **Open…**. Numbers open as a table: a value you change is changed in the session at once. Anything else opens as text, read-only.
- **In the script:** after a run, a line that assigned a variable shows its value at the line's right end: a number, a sparkline for a vector, a heatmap for a matrix.
