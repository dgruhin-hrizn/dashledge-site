---
kind: omlx
summary: Your oMLX model server on the XENEON EDGE: live decode speed, loaded models and memory, usage over the week, and buttons to load and unload models.
needs: An oMLX server
images: /widgets/omlx.jpg = Live decode, unified memory and resident models
---
A live view of oMLX, the MLX model server for Apple silicon: how fast it's generating right now, which models sit in memory, and what the last week looked like. Load or unload a model with a tap.

## What it shows

- **Overview:** live decode speed in tokens per second with a two-minute trend, prefill speed, and how many requests are active or queued. Unified memory with its pressure, averages for the session, cache hits, and the models in memory with their idle unload countdowns.
- **Models:** every model, loaded or not, with **Load** and **Unload**. Before loading, it shows whether the model fits in the memory that's free. Unloading asks first.
- **Usage:** tokens this session, the prompt cache hit rate, a seven-day heatmap of tokens and seven days of decode speed per model.
- **This Mac:** when oMLX runs on the Mac running Dashledge, its chip, GPU cores and memory.
- **Status:** Online, Generating, Prefill, Loading model, Idle, Stale or Offline, with a plain message when the key is wrong or the server is starting.
- **Any size.** The full EDGE shows everything; smaller placements keep the live reading, memory and models and drop the extras.

## Settings

- **Several servers.** Add up to 20 oMLX connections to one placement and switch between them in the widget.

## Connect oMLX

1. Start oMLX with `omlx serve`.
2. In Dashledge, add a connection with its address. That's usually `http://localhost:8000` when oMLX runs on the same Mac, otherwise the address of the Mac running it. A path behind a reverse proxy works too.
3. Paste oMLX's main API key. Live activity and the model controls need it; leave it blank only if authentication is off.
4. Choose **Test**.

Dashledge keeps the key encrypted on your computer and adds it to oMLX's requests itself.
