---
kind: network
summary: Network traffic on the XENEON EDGE: download and upload rates with their peaks over the last 90 seconds, in three looks.
images: /system/family-network.jpg = Family; /system/orbit-network.jpg = Orbit; /system/console-network.jpg = Console
---
How fast your computer is downloading and uploading, live on the EDGE. Dashledge reads it itself, with nothing to install or connect.

## What it shows

- **Download and upload** rates, each with its recent peak.
- **The last 90 seconds.** Family mirrors the two around one axis, download above and upload below, each on its own scale. Orbit draws them as outer and inner rays; Console as two histograms.
- **Your real traffic.** On a Mac it counts the Wi-Fi and Ethernet interfaces. On Windows and Linux it counts every interface except loopback, Docker, virtual machine, VPN and tunnel adapters.

## Settings

Each placement keeps its own.

- **Look:** Family (the default), Orbit or Console.
- **Refresh:** Live (every second), 2, 5 (the default), 10 or 30 seconds. Rates are averaged over the refresh.
- **Colors:** the placement’s primary and accent colors.
