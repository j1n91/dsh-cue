# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License: MITNC-1.1](https://img.shields.io/badge/license-MITNC--1.1-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

Native macOS notifications for DeepSeek Harness Desktop. It sends one system notification when a turn finishes, fails, or waits for an approval, answer, or plan review; clicking it opens that session. No extra UI.

Requires **DeepSeek Harness Desktop `0.4.0` or later** (including pre-releases from `0.4.0-alpha.1`; `0.3.x` is not supported). Tested on macOS only; Windows and Linux are installable but untested.

[简体中文](https://github.com/j1n91/dsh-cue/blob/main/README.md) · [Changelog](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md) · [Architecture](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.en.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-dark.webp">
  <img alt="dsh-cue: macOS native notification examples and four-option Settings panel" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-light.webp" width="1280">
</picture>

> An independent community plugin, not affiliated with or endorsed by DeepSeek or DeepSeek Harness.

## Install

In Desktop, open **Plugins → Add plugin → Install a third-party plugin** and install `dsh-cue`.

You can also install, update, or remove it with the `dsh` CLI:

```sh
dsh plugin --profile desktop add dsh-cue                # install
dsh plugin --profile desktop add github:j1n91/dsh-cue   # install from GitHub
dsh plugin --profile desktop add link:$PWD              # link a local checkout
dsh plugin --profile desktop add dsh-cue@latest         # update to latest
dsh plugin --profile desktop remove dsh-cue             # uninstall (disable in Plugins first)
```

## What it notifies

| Session state | Notification title | Notification body |
| --- | --- | --- |
| Turn completed | `<session> · Finished` | Plain-text excerpt of the last reply |
| Output limit reached | `<session> · Output limit` | Same excerpt |
| Run failed | `<session> · Failed` | Failure reason |
| Waiting for approval | `<session> · Approval needed` | Tool name |
| Waiting for an answer | `<session> · Answer needed` | Question header |
| Plan awaiting review | `<session> · Plan review` | No body |

Clicking a notification brings the window forward and opens that session. Each session holds at most one notification: a newer result replaces the old one, and settling the request or returning to the session withdraws it.

## When it stays quiet

- While the window is focused (configurable in Settings).
- Approvals and questions wait **1.2 seconds (1200 ms)** first; anything handled inside that window never appears.
- Subagent sessions are silent by default (configurable in Settings).
- Turns that ended before the page opened are not replayed.

## Settings

Open **Plugins → Native notifications → Settings**. Changes apply to subsequent notifications immediately:

| Option | Default | Behaviour |
| --- | --- | --- |
| Stay quiet while focused | On | Skip notifications while the window is in front |
| Approval and question delay (ms) | `1200` | Wait this long before notifying (`0–60000`) |
| Notify for subagent sessions | Off | Applies to both turn outcomes and pending requests |
| Include a reply excerpt | On | Attach a plain-text excerpt of the last reply |

The same page provides two diagnostics:

- **Send test notification**: posts one notification directly so you can tell a denied OS permission from a DSH version mismatch.
- **Compatibility hint**: appears automatically if a DSH upgrade changes the session-state interface and turn-end signals stop arriving.

## Permissions and data

- macOS prompts for notification permission on the first post; notifications sent before approval are dropped, so the first one may be missed. Check **System Settings → Notifications → DeepSeek Harness**.
- The window must stay open (background or minimized is fine); nothing arrives after the app quits.
- Sound, banners, and Notification Center styling belong to macOS; the plugin sets no sound.
- With **Include a reply excerpt** enabled, the excerpt enters Notification Center and may show on the lock screen or a shared screen. Turning it off hides the body only: local state keeps only a short plain-text excerpt (never the full reply, reasoning, or tool arguments), and nothing is sent externally.

## Not included

No notification history, badges, custom sounds, webhooks, phone forwarding, or built-in quiet hours. Use macOS Focus and notification settings to control lock-screen and screen-sharing visibility.

## License

[MITNC-1.1](https://github.com/j1n91/dsh-cue/blob/main/LICENSE) (MIT + No Capture: source-available, excludes AI entities that restrict lawful research or VIP-gate frontier models and their affiliates; not an OSI-approved license). Product names and trademarks belong to their respective owners and are used only to describe compatibility.
