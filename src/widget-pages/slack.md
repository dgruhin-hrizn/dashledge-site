---
kind: slackworkspace
summary: Slack on the XENEON EDGE: a full-screen reader for mentions, direct messages and channels, plus ten tiles for watches, threads, pins, people, your status and quiet hours.
needs: A Slack app you create in your workspace
images: /widgets/slack.jpg = The Workspace reader on its built-in sample workspace
trademark: Slack is a trademark of Slack Technologies, LLC.
---
Eleven Slack widgets that share one connection. Keep a reader full screen, or put the one thing you watch for in a corner: mentions, a channel, a keyword, a thread.

## What it shows

- **Workspace:** a three-column reader. Mentions, direct messages and the channels you follow on the left, messages by day in the middle, and the selected message with its thread on the right, with **Open in Slack**. Follow up to 16 channels.
- **Mentions** and **Direct Messages:** what's waiting for you.
- **Channel Watch:** the latest in one channel.
- **Keyword Watch:** any Slack search, kept fresh.
- **Thread Monitor:** a thread's first message and its replies.
- **Channel Pins** and **Channel Bookmarks** for one channel.
- **People Directory:** your workspace's members. Tap someone to message them in Slack.
- **My Status:** your status and when it clears, with Meeting, Focus, Lunch and Clear.
- **Quiet Hours:** snoozed or available, with buttons to snooze notifications for 30 minutes, 1 hour or 2 hours, or end the snooze.
- **Any size.** The reader drops to two columns, then one with a back button, as its section narrows.

Tap any message to open it in Slack; replies and reactions happen there.

## Settings

- **One target per placement** for Channel Watch (a channel), Keyword Watch (a search), Thread Monitor (a thread's link), and Pins and Bookmarks (a channel).

## Connect Slack

1. In Dashledge's Settings, choose **Connect Slack**, then **Create workspace app**. It opens Slack's app page with Dashledge's settings filled in.
2. Install the app to your workspace, then copy its **User OAuth Token**, which starts with `xoxp-`.
3. Paste it into Dashledge. All eleven widgets use this one workspace.

The token stays in your workspace's own app, not a shared one, and Dashledge keeps it encrypted on your computer. Each widget refreshes about once a minute, within Slack's limits.
