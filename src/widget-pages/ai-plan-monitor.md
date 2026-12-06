---
kind: plans
summary: How much of your Claude and Codex subscription limits is left, on the XENEON EDGE: the tightest window on a dial, when it resets, and whether you're on pace.
needs: A Mac with Claude Code or Codex signed in
trademark: Claude is a trademark of Anthropic. Codex and ChatGPT are trademarks of OpenAI.
images: /widgets/ai-plan-monitor.jpg = A Claude and a Codex account, with their weekly windows
---
A card for each Claude and Codex account on this Mac, so you can see how much of your plan is left before you start a long session. It reads the limits the way the Claude and Codex command-line tools see them, with nothing to paste in.

## What it shows

- **One card per account:** the provider, the plan (such as Max, Pro, Plus or Team) and the account's name. More accounts scroll sideways.
- **A dial** with the percent left in the tightest window: the one with least left, or the soonest reset. It turns amber at 25% left and red at 10%.
- **When it resets** ("Resets in 3h 12m") and a pace line: on pace for a given share by the reset, or when you'll run out at this rate.
- **Up to three more windows** as bars, such as 5-hour, Weekly, Opus weekly and Sonnet weekly.
- **Chips** for a limit reached and for banked resets.
- **Honest states:** not signed in, no subscription (an API key or Console sign-in has no plan limits), not installed, can't reach the provider, or the last reading and how old it is. Each comes with the fix, such as running `claude` in Terminal and signing in with `/login`.
- **Any size.** One account on a wide placement puts the dial beside its details; short placements drop the bars and pace line first.

## Settings

Each placement keeps its own.

- **Accounts:** all of them by default, including accounts found later, or the ones you choose. One chosen account shows full size.
- **Names on this placement:** your own names for accounts.
- **Check now** reads every account again.

## Connect your accounts

1. Install Claude Code or Codex on this Mac and sign in with your subscription: run `claude` and `/login`, or sign in to Codex with ChatGPT.
2. Place AI Plan Monitor. It finds the default account of each, plus any extra Claude or Codex configuration folders in your home folder.

There's nothing to paste. Dashledge asks the tools themselves for your limits, about once a minute, and keeps no tokens or email addresses in what it saves.
