import assert from 'node:assert/strict'
import test from 'node:test'

import { createHarness } from './helpers/client-harness.mjs'

/** Deterministic mulberry32: one seed reproduces the exact interleaving. */
const random = ((a = 0xc0ffee) => () => {
  a = (a + 0x6d2b79f5) >>> 0
  let t = a
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
})()

test('seeded random interleavings preserve notification invariants', () => {
  const pick = (limit) => Math.floor(random() * limit)
  const harness = createHarness({ focus: false })
  const ids = ['s0', 's1']
  const host = {}
  const expected = new Set()
  const historical = new Set()
  const publish = () => harness.publishStatus(ids.map((id) => [id, {
    running: host[id].running,
    ...(host[id].pending === undefined ? {} : { pendingInteraction: host[id].pending }),
  }]))
  const checkLive = () => ids.forEach((id) => assert.ok(
    harness.notifications.filter((n) => n.title.startsWith(`${id} · `) && !n.closed).length <= 1,
    `${id} has stacked live notifications`,
  ))
  for (const id of ids) {
    harness.addRow(id, id)
    const running = random() < 0.5
    const history = `history:${id}`
    historical.add(history)
    host[id] = { running, phase: running ? 'open' : 'idle', turn: running ? 11 : 10, exempt: running, key: 0 }
    harness.publishCue(id, { turn: 10, kind: 'completed', closed: true, body: history, notify: true })
  }
  publish()
  for (const id of ids) if (host[id].phase === 'open') {
    harness.publishCue(id, { turn: host[id].turn, kind: 'stopped', closed: false, body: '', notify: false })
  }
  checkLive()
  for (let step = 0; step < 180; step += 1) {
    const id = ids[pick(ids.length)]
    const session = host[id]
    switch (pick(8)) {
      case 0: publish(); break
      case 1: // running toggle outside an open turn
        if (session.phase !== 'open') {
          session.running = !session.running
          if (session.running) session.exempt = false
          publish()
        }
        break
      case 2: // start a turn
        if (session.phase !== 'open') {
          session.turn += 1; session.phase = 'open'
          if (!session.running) { session.running = true; session.exempt = false }
          publish()
          harness.publishCue(id, { turn: session.turn, kind: 'stopped', closed: false, body: '', notify: false })
        }
        break
      case 3: { // abort or complete the open turn
        if (session.phase !== 'open') break
        session.phase = 'closed'
        const complete = random() < 0.6
        const body = complete ? `t:${id}:${session.turn}` : ''
        harness.publishCue(id, { turn: session.turn, kind: complete ? 'completed' : 'stopped', closed: true, body, notify: complete })
        if (session.exempt) session.exempt = false
        else if (complete) expected.add(body)
        if (random() < 0.5) { session.running = false; publish() }
        break
      }
      case 4: harness.resetConnection(); break
      case 5: harness.advance(pick(1500)); break
      case 6: // arm a pending interaction
        session.pending = { key: `k${session.key += 1}`, kind: 'approval', toolName: 'bash' }
        publish()
        break
      case 7: // resolve a pending interaction, or move the clock
        if (session.pending !== undefined) { session.pending = undefined; publish() }
        else harness.advance(pick(1500))
        break
    }
    checkLive()
  }
  const counts = new Map()
  for (const note of harness.notifications) {
    const body = note.options?.body
    if (typeof body !== 'string') continue
    assert.equal(historical.has(body), false, `history was announced: ${body}`)
    if (body.startsWith('t:')) counts.set(body, (counts.get(body) ?? 0) + 1)
  }
  assert.equal(expected.size > 0, true, 'the seed exercises real turn notifications')
  for (const body of expected) assert.equal(counts.get(body), 1, `expected one notification for ${body}`)
  assert.equal([...counts.keys()].every((body) => expected.has(body)), true, 'unexpected turn was notified')
  harness.dispose()
})
