---
kind: comfy
summary: ComfyUI on the XENEON EDGE: live render queues for one or two workers, the node and step, GPU load, live sampler previews and finished images.
needs: ComfyUI on this computer or your network
images: /homelab/comfy.jpg = Two workers rendering
trademark: ComfyUI belongs to its authors.
---
Watch ComfyUI render from across the room. For one or two workers, the EDGE shows what’s rendering, how far along it is, what’s queued, a live preview from the sampler and the images that finished, with GPU load and memory beside them.

## What it shows

- **A summary:** how many jobs are rendering and how many are queued.
- **Each worker:** Rendering, Idle or Offline, the node it’s on and its step (“Node step 12 of 30”), GPU load, the queue and recent jobs.
- **Images:** a live preview while it generates, at most once a second, then the finished image.
- **Hardware:** VRAM, or unified memory on Apple silicon, and the host’s RAM.
- **GPU load from wherever it’s available:** the Crystools node, Dashledge’s observer node on a Mac, the GPU tools on the computer running ComfyUI (`nvidia-smi`, `amd-smi`, `rocm-smi` or `xpu-smi` on Linux, `nvidia-smi` or Windows’ own counters on Windows), over SSH, or a matching Proxmox GPU guest.
- **Any size.** Both workers with previews and hardware on the full EDGE, columns in a tall section, a line per worker in the smallest.

## Settings

Each placement keeps its own.

- **Image while generating:** show (the default), tap to reveal, or hide.
- **Finished image:** show, tap to reveal (the default), or hide. A revealed image hides again after 15 seconds.

## Connect ComfyUI

1. If ComfyUI runs on another machine, start it with `--listen` so it answers on your network. Add `--preview-method auto` for live previews.
2. In Dashledge, add a connection with the worker’s address, such as `http://worker.local:8188`. A token is only needed behind a proxy that asks for one.
3. For a second worker, add a second connection.
4. Optionally, install Dashledge’s observer node in ComfyUI. It shows jobs you queue from ComfyUI’s web page and names the Apple chip.
