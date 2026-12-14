/**
 * Covers the real `index.js` without installing anything.
 *
 * The Host half imports `@deepseek-ai/schemastery` and `zod`, which the DSH Host provides at
 * runtime and which this package deliberately does not vendor. A `node:module` loader hook
 * answers those two specifiers with chainable stubs, so the real module graph is loaded and
 * the projection unit is registered against a fake context. Nothing is installed, and no
 * `node_modules` tree appears.
 */

import assert from 'node:assert/strict'
import * as nodeModule from 'node:module'
import test from 'node:test'

/** A chainable schema node: every modifier records its call and returns the same node. */
const chainable = (kind) => {
  const node = { kind, calls: [] }
  for (const method of ['default', 'volatile', 'description', 'step', 'min', 'max', 'int', 'optional']) {
    node[method] = (...args) => {
      node.calls.push([method, ...args])
      return node
    }
  }
  return node
}

const SCHEMASTERY_STUB = `
const chainable = ${chainable.toString()}
const z = {
  object: (shape) => ({ kind: 'object', shape, calls: [] }),
  boolean: () => chainable('boolean'),
  number: () => chainable('number'),
  string: () => chainable('string'),
}
export default z
`

const ZOD_STUB = `
const chainable = ${chainable.toString()}
export const z = {
  object: (shape) => ({ kind: 'object', shape, calls: [] }),
  boolean: () => chainable('boolean'),
  number: () => chainable('number'),
  string: () => chainable('string'),
}
`

/** The two peer specifiers, and the stub module each one resolves to. */
const STUBS = {
  '@deepseek-ai/schemastery': SCHEMASTERY_STUB,
  zod: ZOD_STUB,
}

const stubUrl = (specifier) => `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`

/** Answer the two peers with stubs; every other specifier resolves as usual. */
const resolveStub = (specifier, context, nextResolve) => (
  STUBS[specifier] === undefined
    ? nextResolve(specifier, context)
    : { url: stubUrl(specifier), shortCircuit: true }
)

if (typeof nodeModule.registerHooks === 'function') {
  // Synchronous in-thread hooks: the current API, and the one Node 26 no longer warns about.
  nodeModule.registerHooks({ resolve: resolveStub })
} else {
  // Older Node (including early 22.x): an off-thread hooks module from a `data:` URL.
  const HOOKS = `
const STUBS = ${JSON.stringify(STUBS)}
export async function resolve(specifier, context, nextResolve) {
  const source = STUBS[specifier]
  if (source !== undefined) {
    return { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true }
  }
  return nextResolve(specifier, context)
}
`
  nodeModule.register(`data:text/javascript,${encodeURIComponent(HOOKS)}`, import.meta.url)
}

const plugin = await import('../index.js')

/** A live configuration: volatile fields are read through `get()` at every read. */
function liveConfig(initial = {}) {
  const live = { notifySubagents: false, includeSummary: true, ...initial }
  const reads = { notifySubagents: 0, includeSummary: 0 }
  return {
    live,
    reads,
    config: {
      notifySubagents: {
        get() {
          reads.notifySubagents += 1
          return live.notifySubagents
        },
      },
      includeSummary: {
        get() {
          reads.includeSummary += 1
          return live.includeSummary
        },
      },
    },
  }
}

/** Apply the plugin against a fake context and capture what it registers. */
function applyPlugin(initial) {
  const { live, reads, config } = liveConfig(initial)
  const registrations = []
  const effects = []
  let disposed = 0
  const ctx = {
    sessionProjections: {
      register(definition) {
        registrations.push(definition)
        return () => {
          disposed += 1
        }
      },
    },
    effect(fn, label) {
      const dispose = fn()
      effects.push({ label, dispose })
      return dispose
    },
  }
  plugin.apply(ctx, config)
  return { live, reads, registrations, effects, disposed: () => disposed }
}

const message = (text) => ({ content: [{ type: 'text', text }] })

/** Fold one finished turn into a projection state through the registered unit. */
function finishedTurn(unit, { origin = 'main', turn = 2, text = 'All tests pass.' } = {}) {
  let state = unit.init({ origin })
  state = unit.apply(state, { type: 'assistant/message', data: { turn, message: message(text) } })
  state = unit.apply(state, { type: 'turn/end', data: { turn, reason: { kind: 'completed' } } })
  return state
}

test('exports the schema, the injection list, and the entry point', () => {
  assert.equal(typeof plugin.apply, 'function')
  assert.deepEqual(plugin.inject, ['sessionProjections'])
  assert.notEqual(plugin.Config, undefined)
  assert.deepEqual(Object.keys(plugin.Config.shape), ['silentWhenFocused', 'graceMs', 'notifySubagents', 'includeSummary'])
  for (const field of Object.values(plugin.Config.shape)) {
    assert.equal(field.calls.some(([method]) => method === 'volatile'), true, 'every field is read live')
  }
})

test('apply registers one cue projection unit that stays out of summary rows', () => {
  const { registrations, effects } = applyPlugin()
  assert.equal(registrations.length, 1)
  const unit = registrations[0]
  assert.equal(unit.key, 'dshCue')
  assert.equal(unit.stateVersion, 1)
  assert.equal(unit.wire.summary, false)
  assert.notEqual(unit.wire.viewSchema, undefined)
  assert.equal(typeof unit.init, 'function')
  assert.equal(typeof unit.apply, 'function')
  assert.equal(typeof unit.wire.view, 'function')
  assert.equal(effects.length, 1)
  assert.equal(effects[0].label, 'dsh-cue: cue projection')
})

test('init and apply fold a session through the registered unit', () => {
  const { registrations } = applyPlugin()
  const unit = registrations[0]

  const initial = unit.init({ origin: 'subagent' })
  assert.equal(initial.turn, -1)
  assert.equal(initial.kind, 'stopped')
  assert.equal(initial.subagent, true)
  assert.equal(unit.init({ origin: 'main' }).subagent, false)

  const state = finishedTurn(unit)
  assert.equal(state.turn, 2)
  assert.equal(state.kind, 'completed')
  assert.equal(state.turnText, 'All tests pass.')
})

test('the wire view follows the live notifySubagents and includeSummary values', () => {
  const { live, reads, registrations } = applyPlugin()
  const unit = registrations[0]
  const state = finishedTurn(unit)

  assert.deepEqual(unit.wire.view(state), { turn: 2, notify: true, kind: 'completed', body: 'All tests pass.' })
  assert.equal(reads.notifySubagents > 0, true, 'the view reads notifySubagents')
  assert.equal(reads.includeSummary > 0, true, 'the view reads includeSummary')

  live.includeSummary = false
  assert.equal(unit.wire.view(state).body, '', 'turning the excerpt off applies on the next read')

  live.includeSummary = true
  assert.equal(unit.wire.view(state).body, 'All tests pass.')

  const subagent = finishedTurn(unit, { origin: 'subagent' })
  assert.equal(unit.wire.view(subagent).notify, false, 'a subagent turn is silent by default')
  live.notifySubagents = true
  assert.deepEqual(unit.wire.view(subagent), { turn: 2, notify: true, kind: 'completed', body: 'All tests pass.' })
})

test('a view with no turn to announce stays silent', () => {
  const { registrations } = applyPlugin()
  const unit = registrations[0]
  assert.deepEqual(unit.wire.view(unit.init({ origin: 'main' })), { turn: -1, notify: false, kind: 'stopped', body: '' })
})

test('the effect adopts the disposer register hands back', () => {
  const { registrations, effects, disposed } = applyPlugin()
  assert.equal(effects.length, 1)
  assert.equal(typeof effects[0].dispose, 'function', 'the composing effect returns a disposer')
  assert.equal(disposed(), 0)

  effects[0].dispose()
  assert.equal(disposed(), 1, 'unloading the row disposes the registered unit exactly once')
  assert.equal(registrations.length, 1)
})
