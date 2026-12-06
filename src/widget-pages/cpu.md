---
kind: cpu
summary: Processor load on the XENEON EDGE: total load, every core and the recent peak, live, in three looks.
images: /system/family-cpu.jpg = Family; /system/orbit-cpu.jpg = Orbit; /system/console-cpu.jpg = Console
---
Your computer’s processor load, live on the EDGE. Dashledge reads it itself, about once a second, so there’s no agent to install and nothing to connect. It works the same on a Mac, a Windows PC and Linux.

## What it shows

- **Total load** as a big percentage, with the number of cores and the recent peak.
- **Every core.** In the Family look, a heat map of each core over the last 90 seconds. Orbit draws one arc per core around a clock face, with the busiest core named. Console lists a row per core under a load histogram.
- **Live or paused.** A badge says **Live** while readings arrive, and **Paused** if they stop for more than a few seconds.
- **Any size.** In a wide section the panels sit side by side. A short section leaves the details out rather than shrinking them, and a very short one drops the header too.

## Settings

Each placement keeps its own.

- **Look:** Family (the default), Orbit or Console, picked from a small sample of each. Family matches Dashledge’s Proxmox and Unraid widgets; Orbit puts 90 seconds of history around a ring with now at 12 o’clock; Console is monospace telemetry with block histograms.
- **Refresh:** Live (every second), 2, 5 (the default), 10 or 30 seconds. Readings are still taken every second, and the load is averaged over the refresh, so a slow refresh doesn’t miss a spike.
- **Colors:** the placement’s primary and accent colors.
