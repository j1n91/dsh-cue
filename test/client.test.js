import assert from 'node:assert/strict'
import test from 'node:test'

import { createHarness } from './helpers/client-harness.mjs'

/** The settle window `client.js` waits before releasing a stopped session's reference. */
const SETTLE_MS = 400

/** Observe one Session as idle, then as running: a watching interval this page started. */
function watch(harness, id = 's1') {
  harness.publishStatus([[id, { running: false }]])
  harness.publishStatus([[id, { running: true }]])
}

/** Drive one turn from in-progress to terminal, then let any settle timer run. */
function finish(harness, id = 's1', value = { turn: 1, kind: 'completed', body: 'All tests pass.', notify: true }) {
  harness.publishCue(id, { turn: value.turn - 1, kind: 'stopped', body: '', notify: false })
  harness.publishCue(id, value)
  harness.advance(SETTLE_MS)
}

test('silence follows whether the window has focus', () => {
  for (const focus of [true, false]) {
    const harness = createHarness({ focus })
    harness.addRow('s1', 'Fix the build')
    watch(harness)
    finish(harness)
    assert.equal(harness.notifications.length, focus ? 0 : 1)
    if (focus === false) {
      assert.equal(harness.notifications[0].title, 'Fix the build · Finished')
      assert.equal(harness.notifications[0].options.body, 'All tests pass.')
    }
    harness.dispose()
  }
})

test('a body-less notification passes no options', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  finish(harness, 's1', { turn: 1, kind: 'completed', body: '', notify: true })
  assert.equal(harness.notifications.length, 1)
  assert.equal(harness.notifications[0].options, undefined)
})

test('failure and output-limit turns use their own titles', () => {
  const failed = createHarness({ focus: false })
  failed.addRow('s1', 'Fix the build')
  watch(failed)
  finish(failed, 's1', { turn: 1, kind: 'error', body: 'network down', notify: true })
  assert.equal(failed.notifications[0].title, 'Fix the build · Failed')
  assert.equal(failed.notifications[0].options.body, 'network down')

  const limited = createHarness({ focus: false })
  limited.addRow('s1', 'Fix the build')
  watch(limited)
  finish(limited, 's1', { turn: 1, kind: 'max-tokens', body: 'The excerpt', notify: true })
  assert.equal(limited.notifications[0].title, 'Fix the build · Output limit')
  assert.equal(limited.notifications[0].options.body, 'The excerpt')
})

test('the Host decides subagent silence', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Subagent work')
  watch(harness)
  finish(harness, 's1', { turn: 1, kind: 'completed', body: '', notify: false })
  assert.equal(harness.notifications.length, 0, 'a subagent turn the Host filtered stays silent')
  finish(harness, 's1', { turn: 2, kind: 'completed', body: 'Done.', notify: true })
  assert.equal(harness.notifications.length, 1)
})

test('a request handled inside the grace window never appears', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } }]])
  harness.advance(1199)
  assert.equal(harness.notifications.length, 0)
  harness.publishStatus([['s1', { running: false }]])
  harness.advance(2000)
  assert.equal(harness.notifications.length, 0)
})

test('a request that outlives the grace window notifies once', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } }]])
  harness.advance(1200)
  assert.equal(harness.notifications.length, 1)
  assert.equal(harness.notifications[0].title, 'Fix the build · Approval needed')
  assert.equal(harness.notifications[0].options.body, 'bash')
})

test('a waiting question carries its header', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: false, pendingInteraction: { key: 'q1', kind: 'question', questions: [{ header: 'Which file?' }] } }]])
  harness.advance(1200)
  assert.equal(harness.notifications[0].title, 'Fix the build · Answer needed')
  assert.equal(harness.notifications[0].options.body, 'Which file?')
})

test('a plan review is titled without repeating its English header', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: false, pendingInteraction: { key: 'p1', kind: 'plan-review', questions: [{ header: 'Plan review' }] } }]])
  harness.advance(1200)
  assert.equal(harness.notifications.length, 1)
  assert.equal(harness.notifications[0].title, 'Fix the build · Plan review')
  assert.equal(harness.notifications[0].options, undefined)
})

test('another session changing state never re-announces a pending request', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  const pending = { key: 'k1', kind: 'approval', toolName: 'bash' }
  harness.publishStatus([['s1', { running: false, pendingInteraction: pending }]])
  harness.advance(1200)
  assert.equal(harness.notifications.length, 1)

  harness.addRow('s2', 'Other')
  harness.mergeStatus([['s2', { running: true }]])
  harness.advance(1200)
  assert.equal(harness.notifications.length, 1, 'the announced request is not announced again')
  assert.equal(harness.notifications[0].closed, false)
})

test('withdrawal is limited to the session in view or the resolved request', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.addRow('s2', 'Other')
  const first = { key: 'a1', kind: 'approval', toolName: 'bash' }
  const second = { key: 'b1', kind: 'question', questions: [{ header: 'Which file?' }] }
  harness.publishStatus([
    ['s1', { running: false, pendingInteraction: first }],
    ['s2', { running: false, pendingInteraction: second }],
  ])
  harness.advance(1200)
  assert.equal(harness.notifications.length, 2)

  harness.viewSession('s1')
  assert.equal(harness.notifications[0].closed, true)
  assert.equal(harness.notifications[1].closed, false)

  harness.publishStatus([['s1', { running: false, pendingInteraction: first }], ['s2', { running: false }]])
  assert.equal(harness.notifications[1].closed, true, 'resolving the other request closes only its session')
})

test('clicking a notification opens the session and withdraws it', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } }]])
  harness.advance(1200)
  harness.notifications[0].onclick()
  assert.deepEqual(harness.opened, ['s1'])
  assert.equal(harness.notifications[0].closed, true)
})

test('dispose withdraws everything and stops deciding', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } }]])
  harness.advance(1200)
  assert.equal(harness.notifications.length, 1)

  harness.dispose()
  assert.equal(harness.notifications[0].closed, true)
  harness.advance(5000)
  assert.equal(harness.notifications.length, 1)

  const armed = createHarness({ focus: false })
  armed.addRow('s1', 'Fix the build')
  armed.publishStatus([['s1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } }]])
  armed.dispose()
  armed.advance(5000)
  assert.equal(armed.notifications.length, 0, 'a disposed plugin never fires its armed timer')
})

test('work that ended before the page watched is not announced', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: true }]])
  harness.publishCue('s1', { turn: 7, kind: 'completed', body: 'Old turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 0)
})

test('later turns in the same running interval are still announced', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: true }]])

  harness.publishCue('s1', { turn: 3, kind: 'stopped', body: '', notify: false })
  harness.publishCue('s1', { turn: 3, kind: 'completed', body: 'In-flight turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 0, 'the turn already running when watching began is excused')

  harness.publishCue('s1', { turn: 4, kind: 'stopped', body: '', notify: false })
  harness.publishCue('s1', { turn: 4, kind: 'completed', body: 'Next turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 1)
  assert.equal(harness.notifications[0].options.body, 'Next turn.')
})

test('a new connection generation re-baselines instead of replaying history', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  harness.publishCue('s1', { turn: 4, kind: 'completed', body: 'Old turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 0, 'the baseline turn is not announced')

  harness.resetConnection()
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 0)

  harness.publishStatus([['s1', { running: false }]])
  harness.advance(SETTLE_MS)
  harness.publishStatus([['s1', { running: true }]])
  harness.publishCue('s1', { turn: 5, kind: 'completed', body: 'Next turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 1, 'a turn that starts after the reset is announced')
})

test('copy follows the interface language, including zh-CN variants', () => {
  const harness = createHarness({ focus: false, locale: 'en' })
  harness.addRow('s1', '修复构建')
  watch(harness)
  harness.setLocale('zh-CN')
  finish(harness)
  assert.equal(harness.notifications[0].title, '修复构建 · 已完成')
})

test('a mid-turn takeover excuses the in-flight turn behind a terminal baseline', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  harness.publishStatus([['s1', { running: true }]])

  // The projection still shows the previous turn, so the baseline is terminal while
  // turn 4 is already running: that in-flight turn must stay excused.
  harness.publishCue('s1', { turn: 3, kind: 'completed', body: 'Previous turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 0, 'the baseline turn is history')

  harness.publishCue('s1', { turn: 4, kind: 'completed', body: 'In-flight turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 0, 'the turn already running when watching began is excused')

  harness.publishCue('s1', { turn: 5, kind: 'completed', body: 'Next turn.', notify: true })
  harness.advance(SETTLE_MS)
  assert.equal(harness.notifications.length, 1, 'a turn that starts while watching is announced')
})

test('repeated reconciles keep one settle timer per watching interval', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  harness.publishStatus([['s1', { running: false }]])
  assert.equal(harness.pendingTimers, 1)
  harness.publishStatus([['s1', { running: false }]])
  assert.equal(harness.pendingTimers, 1, 'a repeated reconcile must not stack another settle timer')
  harness.advance(SETTLE_MS - 1)
  assert.equal(harness.released.filter((id) => id === 's1').length, 0, 'the reference outlives the window')
  harness.advance(1)
  assert.equal(harness.released.filter((id) => id === 's1').length, 1)
})

test('a restart inside the settle window keeps the reference', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  harness.publishStatus([['s1', { running: false }]])
  assert.equal(harness.pendingTimers, 1)

  harness.publishStatus([['s1', { running: true }]])
  assert.equal(harness.pendingTimers, 0, 'running again cancels the pending release')
  harness.advance(SETTLE_MS)
  assert.equal(harness.released.filter((id) => id === 's1').length, 0)

  harness.publishStatus([['s1', { running: false }]])
  harness.advance(SETTLE_MS)
  assert.equal(harness.released.filter((id) => id === 's1').length, 1)
})

test('a connection reset cancels the settle window it replaced', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  harness.publishStatus([['s1', { running: false }]])
  assert.equal(harness.pendingTimers, 1)

  harness.resetConnection()
  assert.equal(harness.pendingTimers, 0)
  harness.advance(SETTLE_MS)
  assert.equal(harness.released.filter((id) => id === 's1').length, 1, 'the reference is released exactly once')
})

test('dispose cancels a pending settle window', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  harness.publishStatus([['s1', { running: false }]])
  assert.equal(harness.pendingTimers, 1)

  harness.dispose()
  assert.equal(harness.pendingTimers, 0)
  harness.advance(SETTLE_MS)
  assert.equal(harness.released.filter((id) => id === 's1').length, 1)
})

test('a closing frame that lands inside the settle window is still announced', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  watch(harness)
  harness.publishCue('s1', { turn: 0, kind: 'stopped', body: '', notify: false })
  harness.publishStatus([['s1', { running: false }]])

  // A background window or IPC jitter can deliver the last frame well after `running: false`.
  harness.advance(SETTLE_MS - 1)
  harness.publishCue('s1', { turn: 1, kind: 'completed', body: 'All tests pass.', notify: true })
  assert.equal(harness.notifications.length, 1, 'the late frame is still read')
  assert.equal(harness.notifications[0].options.body, 'All tests pass.')

  harness.advance(1)
  assert.equal(harness.released.filter((id) => id === 's1').length, 1, 'the reference is released when the window ends')
  harness.dispose()
})

test('dispose unbinds the connection reset listener', () => {
  const harness = createHarness({ focus: false })
  harness.addRow('s1', 'Fix the build')
  assert.equal(harness.resetListeners, 1)
  harness.dispose()
  assert.equal(harness.resetListeners, 0, 'the reset listener is unbound on disposal')
  assert.doesNotThrow(() => harness.resetConnection())
})

test('the grace window is clamped to the documented range', () => {
  const slow = createHarness({ focus: false, graceMs: 999999 })
  slow.addRow('s1', 'Fix the build')
  slow.publishStatus([['s1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } }]])
  slow.advance(59999)
  assert.equal(slow.notifications.length, 0)
  slow.advance(1)
  assert.equal(slow.notifications.length, 1)

  const instant = createHarness({ focus: false, graceMs: -5 })
  instant.addRow('s2', 'Other')
  instant.publishStatus([['s2', { running: false, pendingInteraction: { key: 'k2', kind: 'question', questions: [{ header: 'Which file?' }] } }]])
  instant.advance(0)
  assert.equal(instant.notifications.length, 1)
})
