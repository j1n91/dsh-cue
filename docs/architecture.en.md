# Architecture

[简体中文](architecture.md) · English

Current for dsh-cue `0.3.1`. Notification delivery, click-to-open, the grace window,
withdrawal, and inline settings were measured on macOS with DeepSeek Harness `0.3.0-rc.1`;
the Plugins page, detail preview, inline settings, and notification behavior were re-checked
on `0.3.0-rc.4`. The Host / Client contracts and locale lookup here were re-checked against
the shipped sources of `0.3.0-rc.4` and are unchanged from rc.2 through rc.4. From `0.3.1`
`engines.dsh` declares a lower bound only, and the same contracts were re-checked against the shipped
`0.4.0-alpha.1` sources: `sessionProjections.register`, the Session-list `projectionValues`,
the `uiSession.sessionStatus` snapshot, the `plugins.bundle.config` slot, and `connection/reset`
are unchanged. The Client `inject` now uses the `:` associated-service key, because 0.4 keeps
the dotted form only as a silent `normalizeServiceName` compatibility.

The README describes what the plugin does and how to use it. This document records why it
is built this way: the behaviour measured on a real installation, the decisions those
measurements forced, and the costs that come with them. It is written for the next person
who has to change the plugin without breaking what was verified by hand.

## Scope

One job: tell the person when a session needs them, without adding anything to the
interface. Everything below follows from that, including what the plugin deliberately does
not do: no history, no badge, no sound or icon override, no per-session rules, no external
delivery.

## Terms

| Term | Meaning here |
| --- | --- |
| Notification | One OS notification raised through the renderer's `Notification` constructor. |
| Pending interaction | A request the app is waiting on in a session: an approval, a question, or a plan review. The app exposes at most one per session. |
| Grace window | The delay a pending interaction must outlive before it notifies, so anything handled inside it never appears. |
| Baseline reading | The first cue value a page sees for a session; it records the turn number and never notifies. |
| In-flight excusal | The one completion of a turn already running when the page started watching is not announced. |
| Closed | Projection state field: `assistant/message` opens the current turn (`false`), and `turn/end` (including `stopped` / `aborted`) closes it (`true`). |

## Measured facts

These are observations, not assumptions. Each one rules out an otherwise reasonable design.

| Fact | How it was established | What it forces |
| --- | --- | --- |
| A second notification carrying the same `tag` closes both the old and the new one. | Observed on this installation; the same behaviour is reported in [dsh-notice's channel ADR](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md). | Never pass `tag`. Hold one notification object per session, `close()` it, then construct the next. |
| `close()` on a delivered notification fires `onclose` within about a millisecond. | Observed. | Close-then-show is safe; the map entry can be released synchronously. |
| A background window keeps `visibilityState === 'visible'`. | Observed. | Silence cannot use `visibilityState`; it must use `document.hasFocus()`. |
| macOS attributes a notification to the sending bundle, and a notification sent before the permission decision is dropped while `Notification.permission` still reads `granted`. | Recorded in [dsh-notice's channel ADR](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md) with `usernoted` logs. | The first alert can be silently missing. This is a documented limitation, not a bug to paper over. |
| The approval and question waterfalls are claimed by the official UI before a late-loaded third-party bundle runs. | [dsh-notice's pending-interaction ADR](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0003-pending-interactions-over-waterfall.md). | Do not register waterfall listeners. Read the published `uiSession.sessionStatus` instead. |
| `sessionStatus` exposes `running` plus one `pendingInteraction` whose `kind` is `approval`, `question`, or `plan-review`; a plan review is a question whose intent is `plan-review`. | Read from the shipped `dsh-client-ui-session-status`, `dsh-client-ui-user-questions`, and `dsh-plan-mode` sources of `0.3.0-rc.4`. | Six notification cases map to two sources, not six listeners. |
| The Host-wide Session control stream delivers every client-visible projection, including units declared `summary: false`, into the Client's Session-list snapshot (`projectionValues`). | Read from the shipped `dsh-api-session-controller` and `dsh-session-projection` sources and READMEs of `0.3.0-rc.4`. | The Client can read `dshCue` from `sessions.list` without holding a Session reference or subscribing to its face. |
| Locale files are found through a language chain: `zh-CN` → `zh-CN.json` (also the upper-case region variant) → `zh.json` → `en.json`. | Read from `dsh-plugin-detail`. | One `locale/zh.json` serves every Chinese locale id. |
| `dsh.compatibility` is not read by this release; `engines.dsh` alone gates a plugin. | Read from `dsh-app-boot`'s `evaluatePluginCompatibility`. | Do not ship a compatibility map. It would be dead metadata. |
| `dsh.bundle.platforms` refuses installation on other Host platforms with `unsupported-platform`. | Read from `dsh-plugin-manager`. | A `darwin` gate would block untested platforms outright; the plugin documents macOS instead. |
| A package listed in `dsh.client.inject` that the Host cannot deliver leaves the client entry pending forever. | Reported in [dsh-notify-me's compatibility notes](https://github.com/chromoany/dsh-notify-me/blob/HEAD/docs/compatibility.en.md). | `dsh.client.inject` is not declared at all. |

## Decisions

### D1 — Delivery happens in the renderer

**Context.** On macOS a notification belongs to the bundle that sends it, and that
identity does not survive `exec`/`spawn`. The Host runs in a Node child process and cannot
reach Electron's main process. Only the renderer's `Notification` constructor carries the
app's identity, click callbacks, and focus state.

**Decision.** The Host computes content; the Client raises notifications. The Host's
projection is declared with `summary: false`, so Session summary rows never carry it; the
Host-wide Session control stream still delivers every client-visible projection, and the
Client reads the cue from the Session-list snapshot. Its wire value carries a finished
`{ turn, notify, kind, closed, body }`. The Client decides nothing about the turn.

**Consequences.** No notification when the window is closed. That is accepted, and stated
in the README.

### D2 — One notification per session, never `tag`

**Context.** `tag` would be the obvious way to replace a notification, and it is exactly
what macOS Electron gets wrong here: the two objects cancel each other.

**Decision.** A `Map<sessionId, { notification, kind }>` holds at most one live object per
session. Showing a new one closes the old one and then constructs the next. The map entry
is removed on `close`, on click, and on precise withdrawal.

**Consequences.** No stacking, no ghost entries. The map is the only state that must be
correct for notifications not to leak.

### D3 — Presentation belongs to macOS

**Context.** `silent` and `icon` would override choices the person already made in System
Settings, and an icon can never match the app's own attribution.

**Decision.** The constructor receives a title and, only when non-empty, a body. A
body-less notification is built with one argument, so no empty `body` reaches the system.

**Consequences.** The plugin cannot promise a sound or a banner style. The README says so.

### D4 — Silence is `document.hasFocus()`

**Context.** `visibilityState` stays `visible` when the app is in the background.

**Decision.** Before showing, the Client skips the notification when the configured silence
is on and the document has focus.

**Consequences.** One predicate, read at decision time. Behaviour follows the setting even
if it is changed while the app runs.

### D5 — Pending requests are observed, not claimed

**Context.** The waterfalls that carry approvals and questions are claimed by the official
UI. A listener registered later is never called, so the claim path is unavailable to an
installed plugin.

**Decision.** Subscribe to `uiSession.sessionStatus`, which the official UI publishes after
claiming. Arm the grace window on the interaction's `key`; re-read the live snapshot when
the timer fires; withdraw when the key disappears.

**Consequences.** Notifications survive page refresh and work regardless of bundle order.
Concurrent requests in one session are limited by what the app exposes: one at a time.

### D6 — Text is computed once on the Host

**Context.** The Client should not fold session events, and the notification body is the
same regardless of who shows it.

**Decision.** The fold and the text pipeline live in `lib/` as pure functions. The fold
already cleans and cuts each reply into its notification excerpt (at most 181 code points)
and does the same for the failure message, so the projection state never holds the full
reply. The Host turns that state into the wire value; the Client renders the label and
shows it. Markdown is stripped — including a code fence left unterminated by an
output-limit cut — whitespace collapsed, and text longer than 180 code points is cut at the
last sentence, clause, or space boundary in the final half of the budget, with one `…`.
Sentence ends are preferred over clause separators, which are preferred over spaces; within
one tier the latest mark wins. `__` bold is stripped only at non-intraword boundaries, so
identifiers such as `snake__case__name` survive. The projection state and wire value both
carry `closed`; v0.1.5 added it and bumped `stateVersion` from 2 to 3, so old checkpoints
invalidate and refold. Bump `stateVersion` again whenever the state fields or fold
semantics change.

**Consequences.** The same body for the same reply. The functions are testable with a
plain Node process, which is why they were extracted from `index.js`.

### D7 — Zero build, one client file

**Context.** The Client half must be a browser classic script wrapped in
`window.__ModuleLoader__.load`. The bundler preset that stamps that wrapper is internal to
the Harness monorepo and not published for third-party use.

**Decision.** Write the wrapper by hand, use `React.createElement`, and take React from the
browser module table. Do not introduce a bundler, TypeScript, or a `node_modules` tree.
Host-side pure logic is split into `lib/` because ES modules can import it; the Client stays
one file because the loader factory cannot import siblings.

**Consequences.** No build step, no dependency to keep current. If the loader contract
changes, the wrapper is edited by hand. That is the known cost.

### D8 — Configuration is live and four fields

**Context.** Every field is read at the moment of a decision, so the row form can edit the
plugin while it runs.

**Decision.** `Config` declares exactly four volatile fields. The Client receives the same
volatile references the Host uses and reads them per decision; the form writes through the
row's own mutation API and never keeps a copy. Focus silence, subagent handling, and the
excerpt switch are read when they are used; `graceMs` is read when a pending interaction is
first observed and its grace timer is armed. A later edit therefore affects requests armed
afterwards, while a request already waiting keeps the delay it started with.

An immediate write passes no fixed revision: `ConfigForm` chains consecutive writes on its
latest queued or mirrored revision, so a quick second click is not refused for a stale
revision fence. The subagent switch covers both turn outcomes and pending interactions: the Host
filters outcomes, and the Client filters interactions by the Session row's `origin`.
The row also carries a "Send test notification" diagnostic control and the non-macOS
verification note; both are detailed in D12.

**Consequences.** Edits apply to the next read or arming. A host view that clears a field
falls back to the documented default rather than to `undefined`.

### D9 — Read cues from the Session list; hold no Session reference

**Context.** The earlier design held a live reference while a Session ran, subscribed to
its projection face, and waited a short window after it stopped for the final frame. That
needed reference lifecycle management on the Client and staked a missed notification on a
time window.

**Decision.** Use the Host-wide Session control stream: its baseline and every
`sessionProjections.onEventChanged` frame contain all client-visible projections, and the
Client manager stores them in the Session list's `projectionValues` /
`projectionsBySession`. The plugin only subscribes to `sessions.list` and scans each row's
`projectionValues.dshCue`; it holds no Session reference, subscribes to no face, and has
no extra wait timer. The first cue value seen only establishes a baseline; afterwards `handled` advances
only on a turn with `turn > handled` and `closed: true`, and the first such turn consumes
the one-shot `preexisting` excusal. A stopped/aborted in-flight turn therefore still
consumes the excusal instead of silently swallowing the next turn in the same running
interval. Running state still comes from `uiSession.sessionStatus`, and only marks that
excusal.

`connection/reset` means a new connection generation and a projection replay: `handled` is
kept so replayed historical terminal turns do not notify twice, and `running` /
`preexisting` are kept because they describe turns this page already observed, not the
connection itself. Clearing `running` would make the following `reconcile` mark a turn that
was already in flight before the reset as preexisting and excuse its completion, so a reset
only reconciles against the current status snapshot and re-scans the list. The first
reconcile after reconnecting also runs its cleanup loop, removing `running` / `handled` /
`preexisting`, grace timers, and notes for Sessions that disappeared from the status
snapshot during the disconnect, so no zombie state remains.

**Projection self-check.** Its trigger, delayed re-check, and self-healing are detailed in D12.

**Consequences.** It depends on the control stream keeping non-summary projections; if the
Harness changes that path, re-check it in the breakage table. In exchange there is no held
reference and no time-window guess, and a cue frame that arrives after `running: false` is
still read.

### D10 — Copy lives beside its realm

**Context.** Three places hold text: notification labels and form copy in the Client, and
store metadata in `locale/*.json`.

**Decision.** Runtime copy lives in the Client's two tables because the loader factory
cannot read the locale files; store metadata lives in `locale/*.json` because the Plugin
Manager reads it without activating the plugin. The interface language is derived once from
the locale snapshot (`zh`, `zh-CN`, and `zh-Hans` all resolve to Chinese).

**Consequences.** A wording change touches the place that renders it. There is no shared
message catalogue, and none is worth inventing for two dozen short strings.

### D11 — The two schema packages stay optional peers

**Context.** `index.js` imports `@deepseek-ai/schemastery` and `zod` to declare `Config`
and the projection schemas. The DSH Host provides both at runtime, so the package ships
neither and has no `node_modules` tree. npm 7 and later install peer dependencies
automatically, which would place a second copy of each package beside the Host's own; the
plugin's source could then resolve to the wrong instance, or fail to resolve at all.

**Decision.** Keep both entries in `peerDependencies`, so the range the plugin was written
against stays visible, and mark them `peerDependenciesMeta.optional: true`, so npm never
installs them on the plugin's behalf. Module resolution is left to the Host.

**Consequences.** The Host half cannot be imported in a bare Node process.
`test/index.test.js` loads the real `index.js` through a `node:module` loader hook that
answers those two specifiers with chainable stubs, so the registration is still covered
without installing anything.

### D12 — Projection self-check and the test notification

**Context.** If the Host projection contract changes, the Client silently receives no cues;
users also cannot tell an OS permission failure apart from a Host projection failure.

**Decision.** Only after observing `running: true -> false` with no
`projectionValues.dshCue` in the Session row does the Client wait 500 ms and re-check the
snapshot, avoiding cold-start, empty-session, and late-first-frame false positives. A
confirmed miss is written once to the console and shared with the inline form as a
lightweight hint; any later cue clears it automatically. The form also offers a "Send test
notification" button that directly requests permission and calls the native `Notification`
constructor, reporting sent / denied / unsupported / failed immediately. Non-macOS platforms
only get a verification-scope note; no platform install gate is added.

**Consequences.** The Client gains a diagnostic entry point decoupled from the notification
path, while staying dependency-free, build-free, and free of a separate settings page.

## Breakage points

Everything below is owned by the Harness, not by this plugin. A change in any of them is a
reason to re-run the suite and the manual check, not to guess.

| Surface | Used for | If it changes |
| --- | --- | --- |
| `uiSession.sessionStatus` → `running`, `pendingInteraction.key`, `.kind`, `.toolName`, `.questions` | Every pending-request notification | Update `arm`, `reconcile`, and the copy tests. |
| `sessions.list.byId[].retainedBy.mainView` | Which session is in view, for precise withdrawal | Replace `currentSessionId`. |
| `sessions.list` snapshot's `byId[].projectionValues.dshCue` (delivered by the Host-wide control stream) | Reading each session's cue | Replace `scanCues`, the baseline logic, and the projection self-check. |
| `sessions.list.byId[].origin` | Recognising subagent sessions to filter their pending interactions | Update `isSubagent` and its tests. |
| `plugins.bundle.config` slot with key `dsh-cue` (the package name, which is also the row id) and `form.state` / `form.mutate` | The four-option form and diagnostic/test controls at the top of the detail page | The form disappears; notifications keep working by design. |
| `window.__ModuleLoader__.load` wrapper | Loading the Client at all | Edit the wrapper by hand. |
| `Notification` constructor, `onclick`, `onclose` | Showing, opening, withdrawing | Re-measure before changing the notification policy. |

## Tests

```sh
npm run check   # syntax check plus node --test
npm run test    # the suite alone
```

The suite uses `node:test` only. `lib/` is imported directly by `test/text.test.js` and
`test/turn.test.js`; the real `client.js` runs inside a `node:vm` sandbox built from fake
context services, a fake `Notification`, and virtual timers (`test/helpers/client-harness.mjs`),
and its row form is driven with a minimal React stub by `test/row-config.test.js`. The harness
carries cue values through its Session-list snapshot just as the Client's control stream does. The real
`index.js` is imported by `test/index.test.js`, with the two optional peers stubbed by a
`node:module` loader hook.
`test/dst.test.js` interleaves snapshot updates, `running` toggles, aborted/completed turns,
timer advances, and `connection/reset` with a fixed seed, checking that one session never
has more than one live notification, pre-watch history never notifies, and every non-excused
terminal turn observed after watch notifies exactly once.
`test/manifest.test.js` guards the packaging rules that a future edit could quietly break:
publishable metadata, a `files` whitelist that ships runtime and docs only, human-readable
locale titles, a self-contained icon, README covers served from GitHub Raw and kept out of
the npm package, and a bundle manifest that declares no platform gate, no compatibility map,
and no `dsh.client.inject`.

Still verified by hand, because only a running app can answer them: the rendered icon in
light and dark themes, the system banner and its permission prompt, the inline form's
rendered layout, the test-notification permission feedback and missing-projection hint, and
the click that brings the window forward.

## Deliberate omissions

- `dsh.bundle.platforms`: would refuse installation on every host that was not verified.
- `dsh.compatibility`: no longer read by the Harness.
- The full README as the plugin detail: `meta.detail` points at a one-image document per
  language, keeping the Plugins page short; the full README serves npm and GitHub.
- A native helper, `osascript`, or a server-side delivery path: all of them lose the app's
  notification identity or need a second permission grant.
- Any settings page beyond the row's four fields.
