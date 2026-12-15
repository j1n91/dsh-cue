# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

Native macOS notifications for DeepSeek Harness: one system notification when a session finishes or needs you, with no new interface. Built for the DeepSeek Harness 0.3.x desktop app · [简体中文](https://github.com/j1n91/dsh-cue/blob/main/README.md) · [Changelog](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-dark.webp">
  <img alt="dsh-cue: native macOS notifications and inline plugin settings" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-en-light.webp" width="1280">
</picture>

> Independent community plugin, not affiliated with or endorsed by DeepSeek or the DeepSeek Harness team.

## Core behaviour

- **A notification is state, not a feed.** At most one live notification exists per session: a new result replaces the old one, and a request that is handled or a session brought back into view withdraws its notification. No `tag`, no notification-center backlog.
- **Quiet by default.** Nothing is raised while the window has focus. Approvals and questions wait 1200 ms, so quick answers and automatic approvals never produce noise. Turns that ended before the page started watching are not backfilled.
- **Data minimisation at the source.** The Host folds the log and stores only a cleaned, truncated plain-text excerpt of at most 181 code points. Reasoning and tool arguments never enter a notification. Subagent silence is enforced on the Host side; the Client never receives presentable content.
- **Zero dependencies, zero build, auditable.** No bundler, no `node_modules`, no build output. Host logic lives in [`lib/`](https://github.com/j1n91/dsh-cue/tree/main/lib) and the Client is one hand-written module. Read the source directly to see what it reads and sends.

### When it notifies

| Session state | Title | Body |
| --- | --- | --- |
| A turn finishes | `<session> · Finished` | Plain-text excerpt of the last reply |
| The output limit is hit | `<session> · Output limit` | The same excerpt |
| A turn fails | `<session> · Failed` | The failure message |
| An approval is waiting | `<session> · Approval needed` | Tool name |
| A question is waiting | `<session> · Answer needed` | Question header |
| A plan is waiting for review | `<session> · Plan review` | No body |

`<session>` is the session title. Clicking a notification brings the window forward and opens that session.

## Deliberately not included

- **No badge, sound, history panel, webhook, or mobile forwarding.** The plugin does one thing: call the native notification API. It does not stack another notification channel on top of the system.
- **No in-plugin do-not-disturb schedule or privacy screen.** A reply excerpt is the default expectation in mainstream desktop messaging apps; lock-screen privacy and hiding previews while screen-sharing belong to macOS **Focus / Do Not Disturb** and the system notification **preview policy**. The plugin keeps exactly one "Include a reply excerpt" switch.
- **No platform install gate.** The manifest deliberately omits `dsh.bundle.platforms`, so untested platforms are not blocked from trying it; see Verification scope for the platform support statement.

## Install

Requires the DeepSeek Harness 0.3.x desktop app and the DSH CLI. In **Plugins**, choose **Add plugin** and install `dsh-cue`, or run:

```sh
dsh plugin --profile desktop add dsh-cue
```

Other sources:

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # from GitHub
dsh plugin --profile desktop add link:$PWD              # from a local checkout
```

Update with `dsh plugin --profile desktop add dsh-cue@latest`. To remove it, switch the row off in Plugins first, then run `dsh plugin --profile desktop remove dsh-cue`.

## Configuration

Open **Plugins → Native notifications** and edit the four options in place. Changes apply to the next decision; a request already inside its grace timer keeps the delay captured when it started waiting.

| Option | Default | Effect |
| --- | --- | --- |
| Stay quiet while focused | On | Skip notifications while the window is in front |
| Approval and question delay (ms) | `1200` | Wait this long before notifying; requests handled or auto-approved inside the window never appear |
| Notify for subagent sessions | Off | Applies to both turn outcomes and pending interactions of subagents |
| Include a reply excerpt | On | Attach the cleaned plain-text excerpt of the last reply |

The inline row also has two diagnostic controls:

- **Send test notification**: on click it asks for notification permission directly and tries to show one test notification. The row reports "Test notification sent / permission denied / not supported in this environment / could not send". It bypasses the Host projection, so it separates OS permission failures from Host projection failures.
- **Missing-projection hint**: when the Client observes a session go through `running: true → false` while its Session-list row still has `projectionValues.dshCue === undefined`, it waits 500 ms and re-checks the current snapshot. If the cue is still missing, the form shows a lightweight hint and the console emits one warning; any later snapshot that carries a `dshCue` clears the hint automatically. This usually means the Host projection contract changed and may be caused by a DSH version change.

## Permissions, verification, and data boundaries

### Verification scope

- **Measured on macOS with DeepSeek Harness `0.3.0-rc.1`**: notification delivery, click-to-open, grace window, withdrawal, and inline settings.
- **Contract review against the shipped DeepSeek Harness `0.3.0-rc.2` sources**: `uiSession.sessionStatus`, `projectionValues.dshCue` in the Session-list snapshot, locale lookup, and plugin manifest conventions. This is not a full hands-on retest on rc.2.
- Only macOS has been verified; Windows and Linux are untested, and the inline settings form shows the same verification note on non-macOS platforms.

### OS permission

- macOS asks for notification permission the first time the app posts one. A notification sent before permission is resolved is silently dropped even when `Notification.permission` already reads `granted`, so the very first alert can be missing. Check **System Settings → Notifications → DeepSeek Harness**.
- Sound, banner style, Notification Center, lock-screen previews, and Focus are decided by macOS. The plugin sets no sound and does not replace the icon.
- If **Send test notification** works but finished sessions do not notify, check the missing-projection hint in the row and whether the DSH version changed the Host contract.

### Data and privacy

- With **Include a reply excerpt** on, the notification body enters Notification Center and the macOS local notification store (`usernoted`) through the system, and can appear on the lock screen or in shared-screen previews. Limit that with the system preview setting or turn the option off.
- Turning **Include a reply excerpt** off only hides the notification body. The Host-side local projection checkpoint still holds a cleaned short excerpt, never the full reply, reasoning, or tool arguments. The plugin sends no data to external services.
- The window must stay open; background or minimized is fine. No notifications arrive while the app is closed. A turn already running when the page opens is not announced (its closing result is excused once); turns that start afterwards are. When a session waits on several requests at once, the app exposes only one, so only one notification is raised.

## Architecture & license

- Architecture notes: [docs/architecture.en.md](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.en.md) · [简体中文](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.md)
- License: [MIT](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

dsh-cue is an independent open-source community plugin. It is not affiliated with, endorsed by, sponsored by, or authorized by DeepSeek or the DeepSeek Harness team. Product names and trademarks mentioned here describe compatibility only and belong to their respective owners.
