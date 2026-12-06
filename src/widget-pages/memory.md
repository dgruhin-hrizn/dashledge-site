---
kind: memory
summary: Memory in use on the XENEON EDGE, broken down into wired, app and compressed memory, with swap, in three looks.
images: /system/family-memory.jpg = Family; /system/orbit-memory.jpg = Orbit; /system/console-memory.jpg = Console
---
How much of your computer’s memory is in use, and by what, live on the EDGE. Dashledge reads it itself, with nothing to install or connect.

## What it shows

- **Memory in use**, in GiB of the total.
- **What’s using it.** On a Mac: wired, app, compressed and free memory, as macOS reports them. On Windows and Linux, which don’t report wired and compressed memory, the bar shows used and free.
- **Swap:** how much is on disk.
- **Three ways to read it.** Family stacks it in one bar with a legend. Orbit draws a segmented ring with swap on the outside. Console maps memory into 128 cells, each one 1/128 of your RAM.

## Settings

Each placement keeps its own.

- **Look:** Family (the default), Orbit or Console.
- **Refresh:** Live (every second), 2, 5 (the default), 10 or 30 seconds.
- **Colors:** the placement’s primary and accent colors.
