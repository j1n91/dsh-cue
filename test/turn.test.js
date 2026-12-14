import assert from 'node:assert/strict'
import test from 'node:test'

import { EXCERPT_LIMIT } from '../lib/text.js'
import { assistantText, cachedView, classify, flagsOf, fold, initialState, viewOf } from '../lib/turn.js'

const message = (...blocks) => ({ content: blocks })

test('classifies a turn close reason', () => {
  assert.deepEqual(classify({ kind: 'completed' }), { kind: 'completed', detail: '' })
  assert.deepEqual(classify({ kind: 'max-tokens' }), { kind: 'max-tokens', detail: '' })
  assert.deepEqual(classify({ kind: 'error', error: { message: '`boom` failed' } }), { kind: 'error', detail: 'boom failed' })
  assert.deepEqual(classify({ kind: 'error' }), { kind: 'error', detail: '' })
  assert.deepEqual(classify({ kind: 'aborted' }), { kind: 'stopped', detail: '' })
  assert.deepEqual(classify(null), { kind: 'stopped', detail: '' })
})

test('reads only text blocks from an assistant message', () => {
  assert.equal(
    assistantText(message({ type: 'text', text: 'one' }, { type: 'reasoning', text: 'hidden' }, { type: 'text', text: 'two' })),
    'one\ntwo',
  )
  assert.equal(assistantText(message({ type: 'tool_use', name: 'bash' })), '')
  assert.equal(assistantText(null), '')
  assert.equal(assistantText({}), '')
})

test('starts with no turn and marks subagent sessions', () => {
  const root = initialState('main')
  assert.equal(root.turn, -1)
  assert.equal(root.kind, 'stopped')
  assert.equal(root.detail, '')
  assert.equal(root.summary, '')
  assert.equal(root.subagent, false)
  assert.equal(initialState('subagent').subagent, true)
})

test('folds assistant messages without losing an excerpt to tool-only steps', () => {
  let state = initialState('main')
  state = fold(state, { type: 'assistant/message', data: { turn: 3, message: message({ type: 'text', text: 'First reply' }) } })
  assert.equal(state.turn, 3)
  assert.equal(state.summary, 'First reply')

  const same = fold(state, { type: 'assistant/message', data: { turn: 3, message: message({ type: 'tool_use' }) } })
  assert.equal(same, state, 'a tool-only step keeps the previous excerpt')

  const repeat = fold(state, { type: 'assistant/message', data: { turn: 3, message: message({ type: 'text', text: 'First reply' }) } })
  assert.equal(repeat, state, 'an identical excerpt is not rewritten')

  state = fold(state, { type: 'assistant/message', data: { turn: 4, message: message({ type: 'text', text: 'Second reply' }) } })
  assert.equal(state.turn, 4)
  assert.equal(state.summary, 'Second reply')
  assert.equal(state.kind, 'stopped')
  assert.equal(state.detail, '')
})

test('stores a prepared excerpt instead of the full reply', () => {
  const long = `# Title\n\n${'A sentence. '.repeat(40)}`
  const state = fold(initialState('main'), {
    type: 'assistant/message',
    data: { turn: 1, message: message({ type: 'text', text: long }) },
  })
  assert.equal('turnText' in state, false)
  assert.equal(state.summary.includes('#'), false, 'Markdown is already removed')
  assert.equal(state.summary.endsWith('…'), true)
  assert.equal([...state.summary].length <= EXCERPT_LIMIT + 1, true)
})

test('ignores unrelated and malformed events by reference', () => {
  const state = initialState('main')
  assert.equal(fold(state, { type: 'tool/result', data: {} }), state)
  assert.equal(fold(state, { type: 'assistant/message', data: {} }), state)
  assert.equal(fold(state, { type: 'turn/end', data: {} }), state)
})

test('folds a finished turn into the wire facts', () => {
  let state = initialState('main')
  state = fold(state, { type: 'assistant/message', data: { turn: 2, message: message({ type: 'text', text: 'All tests pass.' }) } })
  state = fold(state, { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(state.kind, 'completed')
  assert.equal(state.summary, 'All tests pass.')

  const again = fold(state, { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(again, state, 'a repeated close of the same turn changes nothing')

  state = fold(state, { type: 'turn/end', data: { turn: 5, reason: { kind: 'error', error: { message: 'network down' } } } })
  assert.equal(state.turn, 5)
  assert.equal(state.kind, 'error')
  assert.equal(state.detail, 'network down')
  assert.equal(state.summary, '', 'a turn closed without a message carries no excerpt')
})

test('decides whether a turn deserves a notification', () => {
  const base = { turn: 2, kind: 'completed', detail: '', summary: 'All tests pass.', subagent: false }
  assert.deepEqual(viewOf(base), { turn: 2, notify: true, kind: 'completed', body: 'All tests pass.' })
  assert.equal(viewOf(base).notify, true)
  assert.equal(viewOf({ ...base, subagent: true }).notify, false)
  assert.equal(viewOf({ ...base, subagent: true }, { notifySubagents: true }).notify, true)
  assert.equal(viewOf({ ...base, kind: 'stopped' }).notify, false)
  assert.equal(viewOf({ ...base, kind: 'stopped' }).body, '')
})

test('keeps a failure message and respects the excerpt switch', () => {
  const failed = { turn: 2, kind: 'error', detail: 'network down', summary: 'ignored', subagent: false }
  assert.equal(viewOf(failed).body, 'network down')
  assert.equal(viewOf(failed, { includeSummary: false }).body, 'network down', 'a failure always carries its message')

  const completed = { turn: 2, kind: 'completed', detail: '', summary: 'All tests pass.', subagent: false }
  assert.equal(viewOf(completed, { includeSummary: false }).body, '')
})

test('never sends an empty body for a code-only reply', () => {
  const value = viewOf({ turn: 2, kind: 'completed', detail: '', summary: '', subagent: false })
  assert.equal(value.body, '')
})

test('stores a prepared failure excerpt', () => {
  const message = 'failed because '.repeat(40)
  const state = fold(initialState('main'), {
    type: 'turn/end',
    data: { turn: 1, reason: { kind: 'error', error: { message } } },
  })
  assert.equal(state.detail.endsWith('…'), true)
  assert.equal([...state.detail].length <= EXCERPT_LIMIT + 1, true)
})

test('ignores turn values that are not integers', () => {
  const state = initialState('main')
  for (const turn of [undefined, '3', 3.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      fold(state, { type: 'assistant/message', data: { turn, message: message({ type: 'text', text: 'x' }) } }),
      state,
    )
    assert.equal(fold(state, { type: 'turn/end', data: { turn, reason: { kind: 'completed' } } }), state)
  }
})

test('flag defaults treat an absent value as the documented default', () => {
  assert.deepEqual(flagsOf(undefined, undefined), { notifySubagents: false, includeSummary: true })
  assert.deepEqual(flagsOf(false, false), { notifySubagents: false, includeSummary: false })
  assert.deepEqual(flagsOf(true, true), { notifySubagents: true, includeSummary: true })
})

test('a cached view recomputes when a live switch changes', () => {
  const base = { turn: 2, kind: 'completed', detail: '', summary: 'All tests pass.', subagent: true }
  const view = cachedView(viewOf)

  const silent = view(base, flagsOf(undefined, undefined))
  assert.equal(silent.notify, false, 'an absent notifySubagents value keeps subagents silent')
  assert.equal(silent.body, '')
  assert.equal(view(base, flagsOf(undefined, undefined)), silent, 'an unchanged state and configuration reuse the value')

  const loud = view(base, flagsOf(true, undefined))
  assert.equal(loud.notify, true)
  assert.equal(loud.body, 'All tests pass.')
  assert.notEqual(loud, silent)

  const bounded = view(base, flagsOf(true, false))
  assert.equal(bounded.notify, true)
  assert.equal(bounded.body, '', 'turning the excerpt off is reflected on the next read')

  const quietAgain = view(base, flagsOf(undefined, undefined))
  assert.equal(quietAgain.notify, false)
  assert.equal(quietAgain.body, '')
})
