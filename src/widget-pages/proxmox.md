---
kind: proxmox
summary: Your Proxmox VE cluster on the XENEON EDGE: CPU and memory, nodes and quorum, running VMs, and GPU load, VRAM and temperature for your GPU guests.
needs: A read-only Proxmox API token
images: /homelab/proxmox.jpg = Cluster, nodes and running VMs
trademark: Proxmox is a trademark of Proxmox Server Solutions GmbH.
---
Your Proxmox VE cluster on the EDGE: how busy it is, whether every node is up, and what each VM is doing. It reads the Proxmox API with a read-only token, and can add live GPU telemetry from the VMs you pass a GPU to.

## What it shows

- **The cluster:** its name, running VMs and containers, CPU and memory dials, and a 10-minute load trend.
- **Nodes and quorum:** how many nodes are online, and **Quorum healthy** or **Quorum lost**.
- **Each node** on a card, four to a page, with CPU, memory, VM count and uptime.
- **Running VMs** with their CPU and memory.
- **GPU guests:** for a VM you map, its GPU load with a one-minute plot, VRAM, temperature and power, read with `nvidia-smi` over SSH every 2 seconds.
- **Any size.** The full EDGE shows it all; a tall section opens the VM list from its card; a strip keeps the VM count, dials, nodes and quorum; the smallest keeps the two dials.
- **Clear status:** Live or Stale, and a plain message when the connection fails.

## Connect Proxmox

1. In Proxmox, open **Datacenter › Permissions › API Tokens** and choose **Add**. Name the token, for example `dashledge`, and copy its secret.
2. Give the token the **PVEAuditor** role on `/`, so it can read your cluster but not change it.
3. In Dashledge, add a connection with any node’s address, usually on port 8006, such as `https://pve.local:8006`, and the token as `user@realm!tokenid=secret`.
4. Add your cluster’s certificate authority, `/etc/pve/pve-root-ca.pem`, so Dashledge trusts your cluster’s certificate for that address only.

For GPU telemetry, map a VM’s ID to an SSH destination on the connection.
