/**
 * dsh-cue Host half.
 *
 * The notification content the Session log can answer is computed here, once, and reaches
 * the Client already finished: which turn ended, whether it completed, hit the output
 * limit, or failed, its plain-text excerpt, and whether the Session is a subagent.
 * The Client only dispatches and withdraws.
 *
 * The fold rules, the text pipeline, and the wire value are pure and live in `lib/`, so
 * `node --test` covers them without a Host. This file only declares the schema and
 * registers the unit.
 */

import z from '@deepseek-ai/schemastery'
import { z as zod } from 'zod'

import { cachedView, flagsOf, fold, initialState, viewOf } from './lib/turn.js'

/** Four live settings — three switches and one numeric delay — rendered by the detail page's Settings form. */
export const Config = z.object({
  silentWhenFocused: z.boolean().default(true).volatile()
    .description('Stay silent while the window has focus.'),
  graceMs: z.number().step(1).min(0).max(60000).default(1200).volatile()
    .description('Delay before a pending approval or question notifies, so anything handled inside it never appears.'),
  notifySubagents: z.boolean().default(false).volatile()
    .description('Notify for subagent Sessions too.'),
  includeSummary: z.boolean().default(true).volatile()
    .description('Attach a plain-text excerpt of the last assistant reply.'),
})

/** Required service: the log-derived per-Session projection registry. */
export const inject = ['sessionProjections']

/** Projection key owned by this plugin. */
const KEY = 'dshCue'

/**
 * Register the cue projection unit.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 * @param {Config} config - validated configuration; volatile fields are read through `get()`.
 * @returns {Promise<void>} resolves once the projection unit is registered.
 */
export async function apply(ctx, config) {
  // The memoized view is per plugin row; a configuration edit is read on the next value.
  const view = cachedView(viewOf)

  const definition = {
    key: KEY,
    stateVersion: 3,
    stateSchema: zod.object({
      turn: zod.number().int(),
      kind: zod.string(),
      closed: zod.boolean(),
      detail: zod.string(),
      summary: zod.string(),
      subagent: zod.boolean(),
    }),
    init: (header) => initialState(header.origin),
    apply: fold,
    wire: {
      // A cue stays out of Session summary rows; the Host-wide control stream still carries
      // every client-visible unit, which is how the Client list snapshot receives it.
      summary: false,
      viewSchema: zod.object({
        turn: zod.number().int(),
        notify: zod.boolean(),
        kind: zod.string(),
        closed: zod.boolean(),
        body: zod.string(),
      }),
      view: (state) => view(state, flagsOf(
        config.notifySubagents.get(),
        config.includeSummary.get(),
      )),
    },
  }

  // Registration belongs to this plugin row's fiber, so its lifetime is exactly the row's,
  // including a link-install reload. Awaiting it keeps activation honest: a registration
  // failure fails the plugin instead of leaving it active with no projection.
  await ctx.sessionProjections.register(definition)
}
