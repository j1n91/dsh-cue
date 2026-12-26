# Architecture

[简体中文](architecture.md) · English

Written for contributors and maintainers: measured facts, design decisions, and host contracts. For usage, see [README.en.md](../README.en.md).

**One job**: send one native notification when a session needs the user, with no extra UI. No notification history, unread badges, sound/icon overrides, per-session rules, or external push.

## Compatibility baseline and data flow

- **Target**: `dsh-cue 0.4.0`, requiring DeepSeek Harness Desktop `>=0.4.0-alpha.1` (`0.3.x` is not supported).
- **Verification**: core behaviour was verified on macOS with `0.3.0-rc.1`; for `0.4.0`, `sessionProjections.register`, Session-list `projectionValues`, `uiSession:sessionStatus`, `plugins.bundle.config`, `configForms`, and `connection/reset` were re-checked against Desktop `0.4.0-alpha.2` sources.

```text
Turn outcomes:        Session log → index.js (dshCue projection) → sessions.list snapshot ┐
                                                                                          ├→ client.js → Notification / Settings tab
Pending interactions: official UI → ctx.uiSession.sessionStatus ──────────────────────────┘
```

## File map

| File | Responsibility |
| --- | --- |
| `index.js` | Host entry: declares the 4 `volatile` settings and registers the `dshCue` projection unit. |
| `lib/turn.js` | Pure functions: folds Session events, classifies turn ends, and computes memoized wire values. |
| `lib/text.js` | Pure functions: strips Markdown/HTML and truncates at a natural boundary within 180 Unicode code points. |
| `client.js` | Single-file Client: dispatches/withdraws notifications, manages grace timers and self-check, registers the Settings form. |
| `cordis.patch.yml` | Inserts the single Host component row (`id: dsh-cue`). |
| `locale/*.json` | Store title, summary, and detail-page pointer (readable before the plugin activates). |

## Terms

| Term | Meaning |
| --- | --- |
| Pending interaction | A request waiting on the user: approval, question, or plan review (at most one exposed per session). |
| Grace window | How long a pending interaction must stay open before notifying; anything handled inside it never appears. |
| Baseline reading | The first cue value observed for a session; records the turn number without notifying. |
| In-flight excusal | A turn already running when the page started watching has its completion excused once. |
| Closed (`closed`) | Set to `false` on `assistant/message` (in progress) and `true` on `turn/end` (including `stopped` / `aborted`). |

## Measured facts

Observed or verified in source; each one dictates a concrete constraint:

| Fact | Source | Constraint |
| --- | --- | --- |
| Sending a second notification with the same `tag` closes both old and new ones. | Measured locally; [dsh-notice ADR 0001](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md). | Never pass `tag`. Track one object per session: `close()`, then construct the next. |
| `close()` fires `onclose` within ~1 ms. | Measured locally. | Close-then-show is safe; map entries can be released synchronously. |
| A background window keeps `visibilityState === 'visible'`. | Measured locally. | Focus silence must check `document.hasFocus()`. |
| macOS drops notifications posted before permission approval while `Notification.permission` still reports `'granted'`. | [dsh-notice ADR 0001](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md) (`usernoted` logs). | The very first alert can be lost; document this OS limit honestly. |
| Official UI claims approval/question waterfalls before late-loaded third-party plugins run. | [dsh-notice ADR 0003](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0003-pending-interactions-over-waterfall.md). | Subscribe to `ctx.uiSession.sessionStatus` instead of registering waterfall hooks. |
| `sessionStatus` exposes `running` and one `pendingInteraction` (`approval` / `question` / `plan-review`). | `0.4.0-alpha.2` source. | Six cases use two data sources; no waterfall listeners. |
| The Host-wide control stream delivers `summary: false` client-visible projections into `projectionValues`. | `0.4.0-alpha.2` source. | Client reads `sessions.list` directly without holding Session references. |
| Locale lookup falls back along `zh-CN` → `zh.json` → `en.json`. | `dsh-plugin-detail` source. | One `locale/zh.json` covers all Chinese locale tags. |
| `dsh.compatibility` is ignored; only `engines.dsh` is checked (`includePrerelease: true`). | `0.4.0-alpha.2` `plugin-compatibility.ts`. | Omit compatibility map; use `>=0.4.0-alpha.1` so alpha builds match. |
| `dsh.bundle.platforms` blocks installation outright on unlisted platforms. | `dsh-plugin-manager` source. | Do not set a platform gate; document macOS-only testing instead. |
| A missing package in `dsh.client.inject` leaves the Client entry pending forever. | [dsh-notify-me compatibility notes](https://github.com/chromoany/dsh-notify-me/blob/HEAD/docs/compatibility.en.md). | Omit `dsh.client.inject`. |

## Decisions

### D1 — Delivery happens in the renderer
On macOS, notification identity belongs to the sending app bundle and does not survive `exec`/`spawn` from the Node Host. Only the renderer's `Notification` carries app identity, click callbacks, and focus state. The Host sends finished `{ turn, notify, kind, closed, body }` values; the Client only dispatches and withdraws. **Trade-off**: no notifications once the app quits.

### D2 — One notification per session, never `tag`
Same-`tag` replacement closes both old and new notifications on macOS Electron. A `Map<sessionId, { notification, kind }>` keeps at most one live notification per session, closing the previous one before showing the next and clearing the entry on `close`, click, or withdrawal. **Trade-off**: lifecycle correctness depends solely on keeping that Map clean.

### D3 — Presentation belongs to macOS
Passing `silent` or `icon` overrides System Settings and breaks native app attribution. Notifications pass only the title, adding `{ body }` only when non-empty. **Trade-off**: the plugin cannot promise a sound or banner style.

### D4 — Silence uses `document.hasFocus()`
Because `visibilityState` stays `'visible'` in the background, dispatch reads the silence switch and `document.hasFocus()` at decision time. Edits take effect on the very next notification.

### D5 — Observe pending requests instead of claiming waterfalls
Subscribe to `ctx.uiSession.sessionStatus`, arm a grace timer keyed by interaction `key`, re-read the live snapshot when the timer fires, and withdraw immediately when `key` disappears. **Upside**: refresh-safe and independent of bundle load order. **Trade-off**: limited to the single concurrent request the app exposes per session.

### D6 — Text is cleaned and cut once on the Host
Pure helpers in `lib/` convert replies and errors to single-line plain text during folding and cut past `180` Unicode code points in the second half (tier order: sentence end → clause mark → space), adding `…`. `__` bold markers are stripped only at non-word boundaries so `snake__case__name` stays intact. State stores only the excerpt, never the full reply. Bump `stateVersion` (currently `3`) when state fields or fold rules change.

### D7 — Zero build, single-file Client
The Client must be a classic script wrapped in `window.__ModuleLoader__.load`, whose bundler preset is internal to Harness. The wrapper is handwritten with `React.createElement` and no bundler, TypeScript, or `node_modules`. Pure Host logic lives in `lib/`; the Client stays in one file because the loader factory cannot import siblings.

### D8 — Four live settings
`Config` marks all four fields `volatile`. The Settings form prefers `props.form`, falling back to `configForms.get('dsh-cue')`, reading via `subscribe` / `getSnapshot` and writing via `form.mutate` without pinning a revision (so rapid clicks chain cleanly). Missing stored config (`value === undefined`) renders schema defaults; explicit `value === null` hides the form. Switches are read per decision; `graceMs` is captured when arming a timer so edits never disturb requests already waiting. The subagent switch filters both Host turn outcomes and Client pending interactions.

### D9 — Read cues from the Session list; hold no Session reference
The Client subscribes to `sessions.list` for `projectionValues.dshCue` without retaining Sessions. The first reading only sets the baseline; `handled` advances only when `turn > handled` and `closed: true`. A turn already running when watching started carries a one-shot `preexisting` excusal consumed on completion or abort. On `connection/reset`, keep `handled`, `running`, and `preexisting` (preventing replays and accidental excusals), re-run `reconcile`, rescan snapshots, and clean up timers/notifications for vanished sessions.

### D10 — Copy lives beside its realm
Runtime strings stay in `client.js`'s two tables (the loader factory cannot read JSON); store metadata stays in `locale/*.json` (readable without activating the plugin). Language resolves once from the locale snapshot (`zh*` → Chinese, else English). A shared catalogue isn't warranted for two dozen short strings.

### D11 — Schema packages live in `dependencies`
The Host resolves `@deepseek-ai/schemastery` and `zod` from the plugin's profile directory, not its internal copy. Declaring them as optional peers caused pnpm to skip them (`ERR_MODULE_NOT_FOUND`). Placing them in `dependencies` (`^3.18.4`, `^4.0.0`) matches official DSH plugins; tests stub them via a `node:module` loader hook.

### D12 — Projection self-check and test notification
When a session's `running` transitions `true → false` with no `dshCue` on its row, wait `500 ms` and re-check once; if still missing, log one console warning and show a hint in Settings, clearing it as soon as any cue arrives. "Send test notification" bypasses dispatch rules to request permission and post a native alert, reporting the result immediately so users can separate OS permission issues from Host contract changes. Non-macOS shows only an untested-platform note.

## Host contracts (breakage points)

Everything below belongs to Harness. If any surface changes, re-run the suite and do a manual check:

| Surface | Used for | If it changes |
| --- | --- | --- |
| `ctx.uiSession.sessionStatus` (Client `inject` key `uiSession:sessionStatus`) | `running` and `pendingInteraction` | Update `arm`, `reconcile`, and copy tests. |
| `sessions.list.byId[].retainedBy.mainView` | Identifying the active session for withdrawal | Replace `currentSessionId`. |
| `sessions.list.byId[].projectionValues.dshCue` | Reading Host-delivered turn cues | Replace `scanCues`, baseline logic, and self-check. |
| `sessions.list.byId[].origin` | Identifying subagent sessions | Update `isSubagent` and tests. |
| `plugins.bundle.config` (key `dsh-cue`, `view: 'page'` only), `props.form`, `configForms.get('dsh-cue')` | Settings tab form and test button | Form disappears; notifications keep working. |
| `window.__ModuleLoader__.load` | Loading the Client script | Adapt the wrapper by hand. |
| `Notification`, `onclick`, `onclose` | Display, click-to-open, withdrawal | Re-measure before altering policy. |

## Tests

```sh
npm run check   # syntax check + node --test
npm run test    # test suite only
```

Uses only Node's built-in `node:test`:
- `test/text.test.js`, `test/turn.test.js`: direct tests for pure helpers in `lib/`.
- `test/client.test.js`: runs the real `client.js` inside `node:vm` via `test/helpers/client-harness.mjs`.
- `test/dst.test.js`: seeded random interleaving (snapshots, aborts, reconnects, timers) checking notification invariants.
- `test/row-config.test.js`: minimal React stub exercising the Settings form and test button.
- `test/index.test.js`: imports the real `index.js` with the two schema dependencies stubbed via a loader hook.
- `test/manifest.test.js`: verifies release metadata, `engines.dsh`, CHANGELOG sync, `files` whitelist, locales, icon, preview SVGs, cover URLs, and forbidden fields.

Still verified manually in a running app: light/dark icons, system banner and first permission prompt, Settings layout, test-notification feedback, compatibility hint, and click-to-open.

## Deliberate omissions

- `dsh.bundle.platforms`: would block installation on untested platforms.
- `dsh.compatibility`: no longer read by Harness.
- Full README as the plugin detail: `meta.detail` points at a single-image doc per language to keep the Plugins page concise.
- Native helpers, `osascript`, or server-side push: lose app attribution or need extra permission grants.
- Any settings page beyond the four fields.
