/**
 * Turn state and notification content for the `dshCue` projection unit.
 *
 * Each Session's committed log events fold into one small plain-JSON state; the Client
 * receives a finished value built from it. The functions here are pure and import only
 * `./text.js`, so `node --test` covers the fold and the content rules without a Host.
 */

import { excerpt, plainText } from './text.js'

/**
 * Read one turn's close reason into the two facts a notification needs.
 * @param {object} reason - `TurnEndReason` from the `turn/end` event.
 * @returns {{ kind: string, detail: string }} the closed outcome and any failure message.
 */
export function classify(reason) {
  const kind = reason !== null && typeof reason === 'object' ? reason.kind : undefined
  if (kind === 'completed' || kind === 'max-tokens') return { kind, detail: '' }
  if (kind === 'error') {
    const message = reason.error !== null && typeof reason.error === 'object' ? reason.error.message : undefined
    return { kind: 'error', detail: typeof message === 'string' ? plainText(message) : '' }
  }
  return { kind: 'stopped', detail: '' }
}

/**
 * Collect the text blocks of one assistant message.
 * @param {object} message - an `assistant/message` payload message.
 * @returns {string} the message's own text, never reasoning or tool content.
 */
export function assistantText(message) {
  if (message === null || typeof message !== 'object') return ''
  const content = message.content
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block === null || typeof block !== 'object') continue
    if (block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n')
}

/**
 * The projection state before any event: no turn yet, nothing to announce.
 * @param {string} origin - the Session header's `origin`.
 * @returns {object} the initial state.
 */
export function initialState(origin) {
  return {
    turn: -1,
    kind: 'stopped',
    closed: true,
    detail: '',
    summary: '',
    subagent: origin === 'subagent',
  }
}

/**
 * Fold one committed Session event into the projection state. Pure and synchronous;
 * events it ignores return the same reference, so unchanged state costs nothing.
 * @param {object} state - the current projection state.
 * @param {object} event - one committed log event.
 * @returns {object} the next state, or the same reference when nothing changed.
 */
export function fold(state, event) {
  if (event.type === 'assistant/message') {
    const turn = event.data?.turn
    if (!Number.isInteger(turn)) return state
    // The state is checkpointed, so keep only the finished notification excerpt,
    // never the full reply.
    const summary = excerpt(plainText(assistantText(event.data?.message)))
    if (turn !== state.turn) {
      // A new turn resets the excerpt even when its first step only calls tools.
      return { ...state, turn, summary, kind: 'stopped', detail: '', closed: false }
    }
    // Later tool-only steps inside the same turn must not wipe what the assistant said.
    if (summary === '') return state
    if (summary === state.summary && state.closed === false) return state
    return { ...state, summary, closed: false }
  }
  if (event.type === 'turn/end') {
    const turn = event.data?.turn
    if (!Number.isInteger(turn)) return state
    const verdict = classify(event.data?.reason)
    const detail = verdict.kind === 'error' ? excerpt(verdict.detail) : ''
    const summary = turn === state.turn ? state.summary : ''
    if (turn === state.turn
      && verdict.kind === state.kind
      && detail === state.detail
      && summary === state.summary
      && state.closed === true) return state
    return { ...state, turn, kind: verdict.kind, detail, summary, closed: true }
  }
  return state
}

/**
 * The value the Client receives: which turn ended, whether it deserves a notification,
 * and the plain-text body.
 * @param {object} state - a folded projection state.
 * @param {object} options - the live configuration.
 * @param {boolean} options.notifySubagents - whether subagent Sessions may notify.
 * @param {boolean} options.includeSummary - whether a completion carries an excerpt.
 * @returns {{ turn: number, notify: boolean, kind: string, closed: boolean, body: string }} the wire value.
 */
export function viewOf(state, { notifySubagents = false, includeSummary = true } = {}) {
  const kind = state.kind
  const interesting = kind === 'completed' || kind === 'max-tokens' || kind === 'error'
  const notify = interesting && (state.subagent !== true || notifySubagents)
  let body = ''
  // Only a value the Client may show carries an excerpt; a silent one stays empty.
  if (notify) {
    body = kind === 'error'
      ? state.detail
      : includeSummary ? state.summary : ''
  }
  return { turn: state.turn, notify, kind, closed: state.closed === true, body }
}

/**
 * Normalize the two live switches for `viewOf`. An absent value falls back to its
 * documented default instead of to a truthy coercion, so a cleared field can never
 * silently enable notifications the plugin says are off by default.
 * @param notifySubagents - the live `notifySubagents` value.
 * @param includeSummary - the live `includeSummary` value.
 * @returns {{ notifySubagents: boolean, includeSummary: boolean }} the flags `viewOf` expects.
 */
export function flagsOf(notifySubagents, includeSummary) {
  return {
    notifySubagents: notifySubagents === true,
    includeSummary: includeSummary !== false,
  }
}

/**
 * Cache one view per projection state, recomputing it when a live switch changes. The
 * cached value is keyed by the state object and both flags, so a configuration edit is
 * reflected on the next read instead of reusing the value computed under the old one.
 * @param compute - `(state, flags) => value`, normally `viewOf`.
 * @returns {(state: object, flags: { notifySubagents: boolean, includeSummary: boolean }) => object} the cached view.
 */
export function cachedView(compute) {
  const memo = new WeakMap()
  return (state, flags) => {
    const cached = memo.get(state)
    if (cached !== undefined
      && cached.notifySubagents === flags.notifySubagents
      && cached.includeSummary === flags.includeSummary) return cached.value
    const value = compute(state, flags)
    memo.set(state, {
      notifySubagents: flags.notifySubagents,
      includeSummary: flags.includeSummary,
      value,
    })
    return value
  }
}
