# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

Native macOS notifications for DeepSeek Harness. When a session finishes, fails, or has an approval, question, or plan review waiting for you, the plugin shows one system notification; clicking it opens that session. It adds no page of its own; the settings live in the plugin's row on the Plugins page.

Built for the DeepSeek Harness 0.3.x desktop app · [简体中文](https://github.com/j1n91/dsh-cue/blob/main/README.md) · [Changelog](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-dark.webp">
  <img alt="dsh-cue: native macOS notifications and inline plugin settings" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-light.webp" width="1280">
</picture>

> Independent community plugin, not affiliated with or endorsed by DeepSeek or the DeepSeek Harness team.

## When it notifies

| Session state | Title | Body |
| --- | --- | --- |
| A turn finishes | `<session> · Finished` | Plain-text excerpt of the last reply |
| The output limit is hit | `<session> · Output limit` | The same excerpt |
| A turn fails | `<session> · Failed` | The failure message |
| An approval is waiting | `<session> · Approval needed` | Tool name |
| A question is waiting | `<session> · Answer needed` | Question header |
| A plan is waiting for review | `<session> · Plan review` | No body |

`<session>` is the session title. Clicking a notification brings the window forward and opens that session.

Each session keeps at most one live notification: a new result replaces the old one, and the notification is withdrawn when the request is handled or when you switch back to that session. The plugin does not pass `tag`, so it does not build up a history in Notification Center.

## When it stays quiet

- Nothing is shown while the window has focus by default; this can be turned off in the settings.
- Approvals and questions wait 1200 ms before notifying. Requests that are approved, answered, or handled automatically during that time never appear.
- Subagent sessions are silent by default and can be enabled separately.
- Turns that ended before the page started watching are not backfilled. A turn already running when the page opens is not announced when it ends; turns that start afterwards are.
- Nothing arrives while the app is closed. A window in the background or minimized is fine.

## What a notification can contain

The Host cleans up the last reply while it folds the session log and keeps a plain-text excerpt of at most 181 code points. Reasoning and tool arguments never enter a notification. Turning off **Include a reply excerpt** leaves the body empty, but the Host's projection state still keeps the cleaned short excerpt.

With **Notify for subagent sessions** off, subagent turn outcomes are marked as silent on the Host, and the Client receives an empty body for them. The Client filters approvals and questions through the same switch.

The plugin has no build step and no runtime dependencies: the Host logic is in [`lib/`](https://github.com/j1n91/dsh-cue/tree/main/lib), the Client is a single hand-written [`client.js`](https://github.com/j1n91/dsh-cue/blob/main/client.js), and a failure in the settings form does not affect notifications.

## What it doesn't do

No notification history, badge, sound, webhook, or mobile forwarding, and no do-not-disturb schedule or privacy screen inside the plugin. Lock-screen previews and hiding content while sharing the screen are left to macOS Focus and the notification preview settings.

The manifest has no platform gate. Windows and Linux can install and try it, but only macOS has been tested.

## Install

Requires DeepSeek Harness `0.3.0-rc.1` or newer, with no upper bound; the CLI commands below need a `dsh` executable on your PATH. In **Plugins**, choose **Add plugin → Install a third-party plugin** to install `dsh-cue`, or run:

```sh
dsh plugin --profile desktop add dsh-cue
```

Other sources:

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # from GitHub
dsh plugin --profile desktop add link:$PWD              # from a local checkout
```

Update with `dsh plugin --profile desktop add dsh-cue@latest`. To remove it, switch the row off in **Plugins** first, then run `dsh plugin --profile desktop remove dsh-cue`.

## Settings

Open **Plugins → Native notifications** and edit the four options in place. Changes apply to the next decision; a request already inside its grace timer keeps the delay captured when it started waiting.

| Option | Default | Effect |
| --- | --- | --- |
| Stay quiet while focused | On | Skip notifications while the window is in front |
| Approval and question delay (ms) | `1200` | Wait this long before notifying; requests handled or auto-approved inside the window never appear |
| Notify for subagent sessions | Off | Applies to both turn outcomes and pending interactions of subagents |
| Include a reply excerpt | On | Attach the cleaned plain-text excerpt of the last reply |

The row also has two diagnostic controls:

- **Send test notification**: on click, it asks for notification permission directly and tries to show one test notification. The row reports “Test notification sent / permission denied / not supported in this environment / could not send”. It bypasses the Host projection, so it separates OS permission failures from Host projection failures.
- **Missing-projection hint**: when the Client sees a session go from `running: true` to `false` while its Session-list row still has `projectionValues.dshCue === undefined`, it waits 500 ms and checks the current snapshot again. If the cue is still missing, the form shows a lightweight hint and the console emits one warning; any later snapshot that contains `dshCue` clears the hint automatically. This usually means the Host projection contract changed and may be related to a DSH version change.

## Permissions and data

### OS permission

- macOS asks for notification permission the first time the app posts one. A notification sent before permission is resolved is silently dropped even when `Notification.permission` already reads `granted`, so the very first alert can be missing. Check **System Settings → Notifications → DeepSeek Harness**.
- Sound, banner style, Notification Center, lock-screen previews, and Focus are decided by macOS. The plugin sets no sound and does not replace the icon.
- If **Send test notification** works but finished sessions do not notify, check the missing-projection hint in the row and whether the DSH version changed the Host contract.

### Data

- With **Include a reply excerpt** on, the notification body enters Notification Center and the macOS local notification store (`usernoted`) through the system, and can appear on the lock screen or in shared-screen previews. Limit that with the system preview setting or turn the option off.
- Turning **Include a reply excerpt** off only hides the notification body. The Host-side local projection checkpoint still holds a cleaned short excerpt, never the full reply, reasoning, or tool arguments. The plugin sends no data to external services.
- The window must stay open; background or minimized is fine. No notifications arrive while the app is closed. A turn already running when the page opens is not announced (its closing result is excused once); turns that start afterwards are. When a session waits on several requests at once, the app exposes only one, so only one notification is raised.

## Verification

- Hands-on checks on macOS with DeepSeek Harness `0.3.0-rc.4` covered the Plugins page, detail preview, inline settings, and notification behavior; the earlier full test record comes from `0.3.0-rc.1`.
- The Host/Client contracts and locale lookup were re-checked against the shipped DeepSeek Harness `0.3.0-rc.4` sources: `uiSession.sessionStatus`, `projectionValues.dshCue` in the Session-list snapshot, locale resolution, and the plugin manifest conventions. The relevant packages have the same source from rc.2 through rc.4.
- Only macOS has been verified; Windows and Linux are untested, and the settings form shows the same scope note on non-macOS platforms.

## Architecture and license

- Architecture notes: [docs/architecture.en.md](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.en.md) · [简体中文](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.md)
- License: [MITNC-1.0](https://github.com/j1n91/dsh-cue/blob/main/LICENSE) (MIT + NO CLAUDE: source-available terms excluding Anthropic and its affiliates; not OSI open source)

dsh-cue is an independent source-available community plugin. It is not affiliated with, endorsed by, sponsored by, or authorized by DeepSeek or the DeepSeek Harness team. Product names and trademarks mentioned here describe compatibility only and belong to their respective owners.
