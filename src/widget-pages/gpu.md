---
kind: gpu
summary: Your Mac’s GPU on the XENEON EDGE: live utilization, the chip’s name and the recent peak, in three looks.
needs: A Mac
images: /system/family-gpu.jpg = Family; /system/orbit-gpu.jpg = Orbit; /system/console-gpu.jpg = Console
---
How hard your Mac’s graphics are working, live on the EDGE. Dashledge reads the GPU’s own utilization from macOS and names the chip, with no app or permission to add. It’s Mac only: on Windows and Linux, the default System page shows your storage volumes in its place.

## What it shows

- **Utilization** as a big percentage and a ring, with the GPU’s name and the recent peak.
- **Activity** over the last 90 seconds. The chart scales itself in quarter steps, so a light load still reads clearly. Orbit draws it as a radar shape; Console adds the peak and the idle floor.
- **Live or paused**, and sizes from the full EDGE down to a thin strip, like the other system widgets.

## Settings

Each placement keeps its own.

- **Look:** Family (the default), Orbit or Console.
- **Refresh:** Live (every second), 2, 5 (the default), 10 or 30 seconds. Readings are averaged over the refresh.
- **Colors:** the placement’s primary and accent colors.
