/**
 * Covers the row-configuration form in the real `client.js`.
 *
 * The form is built with `React.createElement` and `React.useSyncExternalStore` taken from
 * the browser module table, so these tests hand the loader a minimal React stub that returns
 * plain element objects. Nothing is installed and no DOM is involved: the tree is inspected
 * directly, and handlers are called with the event shapes the form reads.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { createHarness } from './helpers/client-harness.mjs'

/** The four fields in the order the form renders them. */
const FIELDS = ['silentWhenFocused', 'graceMs', 'notifySubagents', 'includeSummary']

/** A React stub: elements are plain objects, and the store hook reports invalidations. */
function createReactStub() {
  const stub = {
    invalidations: 0,
    subscriptions: 0,
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children: children.flat() }
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      stub.subscriptions += 1
      subscribe(() => {
        stub.invalidations += 1
      })
      return getSnapshot()
    },
  }
  return stub
}

/** Build a harness whose plugin installed its row form, plus the component it registered. */
function createForm(options = {}) {
  const react = createReactStub()
  const harness = createHarness({ focus: false, locale: 'en', react, ...options })
  return { harness, react, RowConfig: harness.rowConfig }
}

/** A ready form whose mutations are recorded; `writable: false` models a read-only row. */
function createFormState(value = {}, extra = {}) {
  const mutations = []
  const form = {
    state: { status: 'ready', value, revision: 7, ...extra },
    mutate(ops, revision) {
      mutations.push({ ops, revision, argumentCount: arguments.length })
      return Promise.resolve()
    },
  }
  return { form, mutations }
}

const ready = (value = {}, extra = {}) => createFormState(value, extra).form

/** Elements and operations are built inside the `node:vm` realm; compare them as plain JSON. */
const plain = (value) => JSON.parse(JSON.stringify(value))

/** Every node of an element tree, parents before children. */
function walk(node, visit) {
  if (node === null || typeof node !== 'object') return
  visit(node)
  for (const child of node.children ?? []) walk(child, visit)
}

function findAll(root, predicate) {
  const found = []
  walk(root, (node) => {
    if (predicate(node)) found.push(node)
  })
  return found
}

const switchesOf = (root) => findAll(root, (node) => node.type === 'button' && node.props.role === 'switch')
const inputOf = (root) => findAll(root, (node) => node.type === 'input')[0]
const textOf = (root) => {
  const parts = []
  walk(root, (node) => {
    for (const child of node.children ?? []) if (typeof child === 'string') parts.push(child)
  })
  return parts
}

/** Render the form for one page seat. */
const render = (RowConfig, props) => RowConfig(props)

/** Blur the delay box with a raw value, and report what the box was left showing. */
function blur(input, raw) {
  const target = { value: raw }
  input.props.onBlur({ currentTarget: target })
  return target.value
}

test('the form registers under the plugin row key', () => {
  const { harness, RowConfig } = createForm()
  assert.equal(typeof RowConfig, 'function')
  assert.equal(harness.rowRegistration.name, 'plugins.row.config')
  assert.equal(harness.rowRegistration.key, 'dsh-cue#dsh-cue')
  harness.dispose()
})

test('renders nothing outside the page seat or before the form is ready', () => {
  const { harness, RowConfig } = createForm()
  assert.equal(render(RowConfig, { view: 'summary', form: ready({}) }), null, 'the summary seat has no body')
  assert.equal(render(RowConfig, {}), null, 'no view and no form')
  assert.equal(render(RowConfig, { view: 'page' }), null, 'no form')
  assert.equal(render(RowConfig, { view: 'page', form: null }), null, 'a null form')
  assert.equal(render(RowConfig, { view: 'page', form: { mutate() {} } }), null, 'a form with no state')
  assert.equal(render(RowConfig, { view: 'page', form: { state: null, mutate() {} } }), null, 'a null state')
  assert.equal(render(RowConfig, { view: 'page', form: ready({}, { status: 'loading' }) }), null, 'a form that is not ready')
  assert.equal(render(RowConfig, { view: 'page', form: { state: { status: 'ready' }, mutate() {} } }), null, 'a ready form with no value')
  assert.equal(render(RowConfig, { view: 'page', form: { state: { status: 'ready', value: null }, mutate() {} } }), null, 'a null value')
  harness.dispose()
})

test('renders the four rows with their copy', () => {
  const { harness, RowConfig } = createForm()
  const tree = render(RowConfig, { view: 'page', form: ready({ silentWhenFocused: true, graceMs: 1200, notifySubagents: false, includeSummary: true }) })
  assert.notEqual(tree, null)
  assert.equal(switchesOf(tree).length, 3)
  assert.notEqual(inputOf(tree), undefined)

  const words = textOf(tree)
  for (const label of ['Stay quiet while focused', 'Approval and question delay (ms)', 'Notify for subagent sessions', 'Include a reply excerpt']) {
    assert.equal(words.includes(label), true, `renders ${label}`)
  }
  assert.deepEqual(switchesOf(tree).map((node) => node.props['aria-checked']), [true, false, true])
  assert.equal(inputOf(tree).props.defaultValue, '1200')
  harness.dispose()
})

test('every control is labelled and described by its row text', () => {
  const { harness, RowConfig } = createForm()
  const tree = render(RowConfig, { view: 'page', form: ready({}) })
  const controls = [...switchesOf(tree), inputOf(tree)]
  for (const control of controls) {
    const labelledBy = control.props['aria-labelledby']
    const describedBy = control.props['aria-describedby']
    assert.equal(typeof labelledBy, 'string')
    assert.equal(typeof describedBy, 'string')
    assert.equal(findAll(tree, (node) => node.props.id === labelledBy).length, 1)
    assert.equal(findAll(tree, (node) => node.props.id === describedBy).length, 1)
    assert.equal('aria-label' in control.props, false)
  }
  harness.dispose()
})

test('a cleared field falls back to its documented default', () => {
  const { harness, RowConfig } = createForm()
  const tree = render(RowConfig, { view: 'page', form: ready({}) })
  assert.deepEqual(switchesOf(tree).map((node) => node.props['aria-checked']), [true, false, true])
  assert.equal(inputOf(tree).props.defaultValue, '1200')
  harness.dispose()
})

test('a switch click writes through the form mutation API', () => {
  const { harness, RowConfig } = createForm()
  const { form, mutations } = createFormState({ silentWhenFocused: true, graceMs: 1200, notifySubagents: false, includeSummary: true })
  const tree = render(RowConfig, { view: 'page', form })
  const [silent, subagents, summary] = switchesOf(tree)

  silent.props.onClick()
  subagents.props.onClick()
  summary.props.onClick()

  assert.deepEqual(plain(mutations), [
    { ops: [{ op: 'set', path: ['silentWhenFocused'], value: false }], argumentCount: 1 },
    { ops: [{ op: 'set', path: ['notifySubagents'], value: true }], argumentCount: 1 },
    { ops: [{ op: 'set', path: ['includeSummary'], value: false }], argumentCount: 1 },
  ])
  assert.equal(mutations.every((entry) => entry.revision === undefined), true, 'writes chain on the latest revision')
  harness.dispose()
})

test('a refused write leaves the row usable', () => {
  const { harness, RowConfig } = createForm()
  const form = {
    state: { status: 'ready', value: { silentWhenFocused: true }, revision: 1 },
    mutate() {
      throw new Error('read-only')
    },
  }
  const tree = render(RowConfig, { view: 'page', form })
  assert.doesNotThrow(() => switchesOf(tree)[0].props.onClick())

  const rejected = {
    state: { status: 'ready', value: { silentWhenFocused: true }, revision: 1 },
    mutate: () => Promise.reject(new Error('refused')),
  }
  const again = render(RowConfig, { view: 'page', form: rejected })
  assert.doesNotThrow(() => switchesOf(again)[0].props.onClick())
  harness.dispose()
})

test('the delay box clamps out-of-range input', () => {
  const { harness, RowConfig } = createForm()
  const { form, mutations } = createFormState({ graceMs: 1200 })
  const tree = render(RowConfig, { view: 'page', form })
  const input = inputOf(tree)

  assert.equal(blur(input, '999999'), '999999', 'an accepted value is left as typed')
  assert.equal(blur(input, '-5'), '-5')
  assert.equal(blur(input, '1500.6'), '1500.6')
  assert.deepEqual(mutations.map((entry) => entry.ops[0].value), [60000, 0, 1501])
  for (const entry of mutations) assert.equal(entry.argumentCount, 1)
  harness.dispose()
})

test('an empty or unusable delay restores the accepted value without writing', () => {
  const { harness, RowConfig } = createForm()
  const { form, mutations } = createFormState({ graceMs: 1200 })
  const tree = render(RowConfig, { view: 'page', form })
  const input = inputOf(tree)

  assert.equal(blur(input, ''), '1200', 'an emptied box is not a zero')
  assert.equal(blur(input, '   '), '1200')
  assert.equal(blur(input, 'abc'), '1200', 'a value that is not a number is refused')
  assert.equal(blur(input, 'NaN'), '1200')
  assert.equal(blur(input, 'Infinity'), '1200')
  assert.equal(blur(input, '1200'), '1200', 'an unchanged value is not rewritten')
  assert.equal(blur(input, '1200.4'), '1200', 'a value that rounds back to the stored one is not rewritten')
  assert.deepEqual(mutations, [])
  harness.dispose()
})

test('Enter blurs the delay box so the value is committed', () => {
  const { harness, RowConfig } = createForm()
  const tree = render(RowConfig, { view: 'page', form: ready({ graceMs: 1200 }) })
  const input = inputOf(tree)
  let blurred = 0
  const event = { key: 'Enter', currentTarget: { blur: () => { blurred += 1 } } }
  input.props.onKeyDown(event)
  assert.equal(blurred, 1)

  let untouched = 0
  input.props.onKeyDown({ key: 'a', currentTarget: { blur: () => { untouched += 1 } } })
  assert.equal(untouched, 0)
  harness.dispose()
})

test('a read-only row disables every control', () => {
  const { harness, RowConfig } = createForm()
  const tree = render(RowConfig, { view: 'page', form: ready({ silentWhenFocused: true, graceMs: 1200 }, { writable: false }) })
  for (const node of switchesOf(tree)) {
    assert.equal(node.props.disabled, true)
    assert.equal(node.props.style.opacity, 0.6)
  }
  assert.equal(inputOf(tree).props.disabled, true)
  assert.equal(inputOf(tree).props.style.opacity, 0.6)
  harness.dispose()
})

test('copy follows the interface language, including zh-CN variants', () => {
  const { harness, react, RowConfig } = createForm({ locale: 'en' })
  const form = ready({ graceMs: 1200 })
  const english = textOf(render(RowConfig, { view: 'page', form }))
  assert.equal(english.includes('Stay quiet while focused'), true)
  assert.equal(react.subscriptions > 0, true, 'the form subscribes to language changes')

  harness.setLocale('zh-CN')
  assert.equal(react.invalidations > 0, true, 'a language change invalidates the snapshot')
  const chinese = textOf(render(RowConfig, { view: 'page', form }))
  for (const label of ['窗口聚焦时保持安静', '授权与提问的延迟（毫秒）', '也通知子代理会话', '附带回复摘要']) {
    assert.equal(chinese.includes(label), true, `renders ${label}`)
  }
  assert.equal(chinese.includes('Stay quiet while focused'), false)

  harness.setLocale('zh-Hans')
  assert.equal(textOf(render(RowConfig, { view: 'page', form })).includes('窗口聚焦时保持安静'), true)

  harness.setLocale('fr')
  assert.equal(textOf(render(RowConfig, { view: 'page', form })).includes('Stay quiet while focused'), true, 'an unknown language falls back to English')
  harness.dispose()
})

test('the four fields keep their documented order', () => {
  const { harness, RowConfig } = createForm()
  const tree = render(RowConfig, { view: 'page', form: ready({}) })
  const rows = findAll(tree, (node) => FIELDS.includes(node.props.key))
  assert.deepEqual(rows.map((node) => node.props.key), FIELDS)
  harness.dispose()
})
