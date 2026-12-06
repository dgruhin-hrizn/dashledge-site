---
kind: unraid
summary: Your Unraid server on the XENEON EDGE: array health and capacity, every disk slot, performance charts, SMART alerts and Docker containers.
needs: The Unraid Management Agent plugin
images: /homelab/unraid.jpg = Array, performance, disk health and Docker
trademark: Unraid is a trademark of Lime Technology.
---
Your Unraid server at a glance, across the EDGE: whether the array is healthy, how full it is, what every disk is doing, and which containers are busy. It reads the Unraid Management Agent, a community plugin you install from Unraid’s Apps tab.

## What it shows

- **The array:** its state, terabytes free on a capacity meter, how much is used of the total, and parity status or a parity check in progress.
- **Every slot** in a bay rack, with parity, faulty, missing and sleeping disks marked, and the count of data and parity disks.
- **Performance:** CPU with its temperature, memory and network over the last 5 minutes, and array and pool I/O over the last 30.
- **Disk health:** alerts from SMART results and disk status.
- **Docker:** running containers by CPU and memory, with unhealthy ones flagged.
- **Tap for more:** inspectors for the disk inventory, disk health and every container.
- **Any size.** Three columns on the full EDGE; capacity, parity, health and one chart in a tall section; capacity beside disk health in a strip.
- **Honest status:** Live, Partial with the parts that failed, or Last reading when data is more than 30 seconds old.

## Connect Unraid

1. In Unraid, open **Apps**, search for **Unraid Management Agent** and install it.
2. In Dashledge, add a connection with the agent’s address. It listens on port 8043 and ends in `/api/v1/`, such as `http://tower.local:8043/api/v1/`.
3. If you set an API token in **Settings › Utilities › Unraid Management Agent**, paste it too. It’s optional.

Dashledge keeps the token encrypted on your computer.
