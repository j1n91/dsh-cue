# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue)](https://www.npmjs.com/package/dsh-cue) [![CI](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml/badge.svg)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml) ![DSH version](https://img.shields.io/badge/DSH-0.3.x-6b7280) [![License MIT](https://img.shields.io/badge/license-MIT-6b7280)](LICENSE)

Native notifications for DeepSeek Harness sessions. Nothing is added to the interface.

[简体中文](README.md) · English

![dsh-cue preview: native macOS notifications and inline plugin settings](docs/preview.en.png)

## When it notifies

A notification is raised only when a session reaches a state that needs you.

| Session state | Title | Body |
| --- | --- | --- |
| A turn finishes | `<session> · Finished` | Plain-text excerpt of the last reply |
| The output limit is hit | `<session> · Output limit` | The same excerpt |
| A turn fails | `<session> · Failed` | The failure message |
| An approval is waiting | `<session> · Approval needed` | Tool name |
| A question is waiting | `<session> · Answer needed` | Question header |
| A plan is waiting for review | `<session> · Plan review` | — |

> `<session>` is the session title. One notification exists per session: a new one closes the previous one first, and clicking it brings the window forward and opens that session.

## Install

Requires DeepSeek Harness `0.3.x` desktop. Verified on `0.3.0-rc.1`.

### In the DSH interface

In **Plugins**, choose **Add plugin** and install `dsh-cue`, then switch the **Native notifications** row on.

### With the CLI

From a terminal with the DSH CLI, install the package and select the bundle in Plugins:

```sh
dsh plugin --profile desktop add dsh-cue
```

Other sources:

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # from GitHub
dsh plugin --profile desktop add link:$PWD              # from a local checkout
```

### Update and remove

Update:

```sh
dsh plugin --profile desktop add dsh-cue@latest
```

To remove it, switch the row off in Plugins and then run:

```sh
dsh plugin --profile desktop remove dsh-cue
```

## Configuration

Open **Plugins**, find the **Native notifications** row, and edit its four options in place. Changes apply immediately.

| Option | Default | Effect |
| --- | --- | --- |
| Stay quiet while focused | On | Skip notifications while the window is in front |
| Approval and question delay (ms) | `1200` | Wait this long before notifying; requests handled inside it never appear |
| Notify for subagent sessions | Off | Subagent work is usually short background work |
| Include a reply excerpt | On | Attach the plain-text excerpt of the last reply |

The interface follows the app language: English or Chinese.

## Design

- **Quiet while you are looking.** Nothing is raised while the window has focus.
- **A grace window.** An approval or question answered within 1.2 seconds never appears.
- **Exact withdrawal.** Returning to the window, or resolving a request, closes only that session's notification; other sessions are untouched.
- **Plain text.** Code blocks, headings, links, and tags are removed (a link keeps its text and loses its URL), and whitespace is collapsed. A reply longer than 180 characters is cut at the last sentence, clause, or space boundary in its second half and ends with one `…`.
- **One session, one notification.** A second alert replaces the first instead of stacking.
- **No new surface.** No sidebar entry, badge, sound, icon override, history, or external service.

**Deliberately not included:** notification history, unread counts, custom sounds, per-session rules, webhooks, and anything else that would need its own settings page.

## Permissions and limitations

### System permissions and privacy

- macOS asks for notification permission the first time the app posts one. A notification sent before you answer is dropped, so the very first alert can be missing. Check **System Settings → Notifications → DeepSeek Harness**.
- Sound, banner style, Notification Center, and Focus are decided by macOS. The plugin sets neither sound nor icon.
- **Include a reply excerpt** is on by default and puts an excerpt of the last reply in the notification body, so it can appear in a macOS lock screen or Notification Center preview. In an office or while sharing your screen, turn the option off, or change the preview setting in **System Settings → Notifications**.

### Operating boundaries

- The window must be open; background or minimized is fine. No notifications arrive while the app is closed.
- There is no backfill: work already running when the page opens is not announced. Turns that start afterwards are.
- Subagent sessions are silent unless the option above is on.
- If a session is waiting on several requests at once, the app exposes one, so it raises one notification.
- Verified on macOS with DeepSeek Harness `0.3.0-rc.1`. Other desktop platforms are untested.

> **Quick check:** start a task in a session, switch to another app, and wait for the turn to end.

## Architecture & License

- Architecture notes: [docs/architecture.en.md](docs/architecture.en.md) · [简体中文](docs/architecture.md)
- License: [MIT](LICENSE)
