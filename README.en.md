# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

Native macOS notifications for DeepSeek Harness. It posts a system notification when a session finishes, fails, or waits on an approval, a question, or a plan review, and clicking it brings that session back. It adds no page of its own.

**Requires DeepSeek Harness `0.3.0-rc.1` or newer, with no upper bound** — 0.4 and later releases work the same way. Tested on macOS only.

[简体中文](https://github.com/j1n91/dsh-cue/blob/main/README.md) · [Changelog](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md) · [Architecture](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.en.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-dark.webp">
  <img alt="dsh-cue: native macOS notifications for session outcomes" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-light.webp" width="1280">
</picture>

> An independent community plugin, not affiliated with or endorsed by DeepSeek or DeepSeek Harness.

## What it notifies

| Session state | Title | Body |
| --- | --- | --- |
| Turn completed | `<session> · Completed` | A plain-text excerpt of the last reply |
| Output limit reached | `<session> · Output limit` | The same excerpt |
| Run failed | `<session> · Failed` | The failure reason |
| Waiting for approval | `<session> · Approval needed` | The tool name |
| Waiting for an answer | `<session> · Answer needed` | The question header |
| Plan awaiting review | `<session> · Plan review` | No body |

`<session>` is the session title. Clicking a notification brings the window forward and opens that session.

One notification per session at a time: a newer result replaces the older one, and a settled request or a return to that session withdraws it. Nothing accumulates in Notification Center.

## When it stays quiet

- While the window has focus, by default; turn that off in settings.
- Approvals and questions wait 1200 ms first; anything released or answered inside that window never appears.
- Subagent sessions are skipped by default; switch them on separately.
- Turns that ended before the page opened are not replayed, and nothing is posted after the app quits (a background or minimized window is fine).

## Settings

Open **Plugins → Native notifications** and edit the four options under the **Settings** tab. Changes apply to the next decision.

| Option | Default | Behaviour |
| --- | --- | --- |
| Stay silent while focused | On | Skip notifications while the window is in front |
| Delay for approvals and questions (ms) | `1200` | Wait this long before notifying; requests settled or auto-released meanwhile never appear |
| Notify subagent sessions too | Off | Applies to both turn results and pending interactions |
| Attach a reply excerpt | On | Adds a cleaned plain-text excerpt of the last reply |

The same page carries two diagnostics:

- **Send a test notification**: bypasses the Host projection, asks for system permission, and posts one notification, so a permission problem and a projection problem are easy to tell apart.
- **Missing projection hint**: appears when a session finished but the list still carries no `dshCue` projection. That usually means the Host's projection contract changed.

## Install

The CLI commands below need a `dsh` executable on your PATH. In **Plugins**, choose **Add plugin → Install a third-party plugin**, or run:

```sh
dsh plugin --profile desktop add dsh-cue
```

Other sources:

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # from GitHub
dsh plugin --profile desktop add link:$PWD              # from a local checkout
```

Update with `dsh plugin --profile desktop add dsh-cue@latest`. To remove it, switch the row off in **Plugins** first, then run `dsh plugin --profile desktop remove dsh-cue`.

## Permissions and data

- macOS asks for notification permission the first time one is posted; a notification sent before that grant is silently dropped, so the very first one may not arrive. Check **System Settings → Notifications → DeepSeek Harness**.
- Sound, banner style, Notification Center, and lock-screen previews belong to macOS; the plugin sets no sound.
- With the reply excerpt on, that text reaches Notification Center and may appear on the lock screen or a shared screen. Turning it off hides the body only: the Host's local projection keeps the cleaned short excerpt, never the full reply, the reasoning, or tool arguments. The plugin sends no data to any external service.
- The window has to stay open (background or minimized is fine); nothing is delivered after the app quits.

## Not included

No notification history, badges, sounds, webhooks, or phone forwarding, and no in-plugin focus schedule. Lock-screen previews and screen-sharing behaviour belong to macOS Focus and notification settings.

The manifest declares no platform restriction, so Windows and Linux can install it for a try, but only macOS has been tested.

## License

[MITNC-1.0](https://github.com/j1n91/dsh-cue/blob/main/LICENSE) (MIT + NO CLAUDE: a source-available license that excludes Anthropic and its affiliates; not OSI-approved).

dsh-cue is an independent source-available community plugin with no affiliation, partnership, endorsement, or authorization from DeepSeek or DeepSeek Harness. Product names and trademarks are used only to describe compatibility and belong to their owners.