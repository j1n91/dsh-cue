/**
 * dsh-cue Client half.
 *
 * The notification logic decides nothing about the turn: it reads finished values (the Host
 * projection for turn outcomes, the shared pending-interaction table for approvals and
 * questions), then dispatches, silences, withdraws, and opens. It owns exactly one timer —
 * the grace window a pending request must outlive.
 *
 * The configuration form is a separate, optional contribution to the Plugins page's
 * `plugins.row.config` slot. It is installed through `ctx.inject`, so a future slot-contract
 * change that makes it fail can only lose the form, never the notifications.
 *
 * Measured behaviour this code encodes (this installation):
 *   - a second notification carrying the same `tag` silently kills both, so `tag` is never used;
 *   - `close()` on a delivered notification fires `onclose` within ~1ms, so close-then-show is safe;
 *   - a background window keeps `visibilityState === 'visible'`, so silence uses `hasFocus()`.
 *
 * `docs/architecture.md` records the reasoning, the evidence, and the costs behind these.
 */

window.__ModuleLoader__.load({
  id: 'dsh-cue',
  factory(require) {
    /** Projection key owned by the Host half. */
    const CUE = 'dshCue'
    /** Pending-interaction kinds this plugin may hold a notification for. */
    const PENDING = ['approval', 'question']
    /**
     * How long a closing turn's projection frame may take to land before the reference is
     * released. A background window or IPC jitter can deliver the last `dshCue` frame well
     * after `running: false`, so the window is generous rather than tight.
     */
    const SETTLE_MS = 400
    /** The Plugins page's row-configuration key: `<package>#<row id>`. */
    const ROW_KEY = 'dsh-cue#dsh-cue'

    /**
     * Read one synced configuration value. The browser face receives the same `Volatile`
     * references the Host uses, so a field may be a reference object rather than a value.
     * Reads happen at decision time, never once at startup, so a live edit applies at once.
     * @param value - the synced field.
     * @param fallback - the default when the field is absent or unreadable.
     * @returns the current value.
     */
    const readValue = (value, fallback) => {
      try {
        if (value !== null && typeof value === 'object' && typeof value.get === 'function') return value.get()
        return value ?? fallback
      } catch {
        return fallback
      }
    }

    /**
     * The active interface language. A BCP 47 id such as `zh-CN` or `zh-Hans` resolves to
     * Chinese through its first segment; everything else falls back to English.
     * @param snapshot - a locale service snapshot, or undefined when the service is absent.
     * @returns 'zh' or 'en'.
     */
    const languageOf = (snapshot) => (String(snapshot?.active).startsWith('zh') ? 'zh' : 'en')

    /** Copy for the four configuration rows, in both interface languages. */
    const COPY = {
      zh: {
        silentWhenFocused: ['窗口聚焦时保持安静', '窗口在前台时跳过通知，不打断正在看的你。'],
        graceMs: ['授权与提问的延迟（毫秒）', '等待这么久仍未处理才提醒；期间已被放行或回答的绝不出现。'],
        notifySubagents: ['也通知子代理会话', '子代理通常是短暂的后台工作，默认不打扰。'],
        includeSummary: ['附带回复摘要', '正文附带最后一段回复的纯文本摘要。'],
      },
      en: {
        silentWhenFocused: ['Stay quiet while focused', 'Skip notifications while the window is in front.'],
        graceMs: ['Approval and question delay (ms)', 'Wait this long before notifying; anything handled inside it never appears.'],
        notifySubagents: ['Notify for subagent sessions', 'Subagent work is usually short background work, silent by default.'],
        includeSummary: ['Include a reply excerpt', 'Attach a plain-text excerpt of the last reply to the body.'],
      },
    }

    /** Display fallbacks, used only when the Host view omits a cleared field. */
    const FALLBACK = { silentWhenFocused: true, graceMs: 1200, notifySubagents: false, includeSummary: true }

    /** Notification copy, in both interface languages. */
    const TEXT = {
      zh: {
        finished: '已完成', limit: '输出达上限', failed: '出错',
        approval: '等待确认', question: '等待回答', review: '方案待评审', session: '会话',
      },
      en: {
        finished: 'Finished', limit: 'Output limit', failed: 'Failed',
        approval: 'Approval needed', question: 'Answer needed', review: 'Plan review', session: 'Session',
      },
    }

    /**
     * Build the row-configuration view.
     * @param locale - the Client locale service, for the active language and its changes.
     * @returns the component.
     */
    const buildRowConfig = (locale) => {
      const React = require('react')
      const h = React.createElement

      /** Follow the application's active language; the snapshot is stable between changes. */
      const useActiveLocale = () => React.useSyncExternalStore(
        (listener) => locale.subscribe(listener),
        () => locale.getLocale(),
      )

      const listStyle = { display: 'grid', gap: '14px' }
      const rowStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px' }
      const textStyle = { minWidth: '0' }
      const labelStyle = { fontSize: '13px', fontWeight: '500', lineHeight: '1.4', color: 'var(--dsw-alias-label-primary)' }
      const hintStyle = { marginTop: '2px', fontSize: '12px', lineHeight: '1.5', color: 'var(--dsw-alias-label-secondary)' }
      const trackBase = {
        position: 'relative',
        flex: 'none',
        width: '36px',
        height: '20px',
        padding: '0',
        border: 'none',
        borderRadius: '10px',
        cursor: 'pointer',
        transition: 'background-color 140ms ease',
      }
      const thumbBase = {
        position: 'absolute',
        top: '2px',
        left: '2px',
        width: '16px',
        height: '16px',
        borderRadius: '50%',
        background: 'var(--dsw-alias-bg-base)',
        transition: 'transform 140ms ease',
      }
      const inputStyle = {
        flex: 'none',
        width: '88px',
        height: '28px',
        padding: '0 8px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '13px',
        fontVariantNumeric: 'tabular-nums',
      }

      /**
       * Render the four fields the Host exposes for this row.
       * @param props - the page supplies `view` and, for a page, the live form.
       * @returns the page's configuration body, or null for the summary seat.
       */
      return function RowConfig(props) {
        // Read the active language on every render and re-render when it switches.
        const snapshot = useActiveLocale()
        const words = COPY[languageOf(snapshot)]
        const form = props?.form
        if (props?.view !== 'page' || form === undefined || form === null) return null
        const state = form.state
        if (state?.status !== 'ready' || state.value === undefined || state.value === null) return null
        const values = state.value
        const writable = state.writable !== false

        const commit = (field, value) => {
          try {
            void form.mutate([{ op: 'set', path: [field], value }], state.revision).catch(() => {})
          } catch {
            // A refused write leaves the previous value visible; the Host owns validation.
          }
        }

        const numeric = (field, value) => {
          const clamp = (raw) => {
            // An emptied box is not a zero: it must not overwrite the stored delay.
            if (String(raw).trim() === '') return undefined
            const parsed = Number(raw)
            if (!Number.isFinite(parsed)) return undefined
            return Math.min(60000, Math.max(0, Math.round(parsed)))
          }
          return h('input', {
            key: `${field}-${String(value)}`,
            type: 'number',
            min: 0,
            max: 60000,
            step: 1,
            defaultValue: String(value),
            'aria-label': words[field][0],
            disabled: !writable,
            style: { ...inputStyle, opacity: writable ? 1 : 0.6 },
            onBlur: (event) => {
              const input = event.currentTarget
              const next = clamp(input.value)
              if (next === undefined || next === value) {
                // Nothing was committed; restore the accepted value instead of leaving
                // an empty or out-of-range box behind.
                input.value = String(value)
                return
              }
              commit(field, next)
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            },
          })
        }

        const toggle = (field, value) => h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': value === true,
          'aria-label': words[field][0],
          disabled: !writable,
          style: {
            ...trackBase,
            opacity: writable ? 1 : 0.6,
            background: value === true
              ? 'var(--dsw-alias-brand-primary)'
              : 'var(--dsw-alias-state-idle-primary)',
          },
          onClick: () => commit(field, value !== true),
        }, h('span', {
          style: value === true ? { ...thumbBase, transform: 'translateX(16px)' } : thumbBase,
        }))

        const rows = ['silentWhenFocused', 'graceMs', 'notifySubagents', 'includeSummary'].map((field) => {
          const value = values[field] ?? FALLBACK[field]
          const control = field === 'graceMs' ? numeric(field, value) : toggle(field, value)
          return h('div', { key: field, style: rowStyle }, h('div', { style: textStyle },
            h('div', { style: labelStyle }, words[field][0]),
            h('div', { style: hintStyle }, words[field][1]),
          ), control)
        })

        return h('div', { style: listStyle }, rows)
      }
    }

    return {
      inject: ['sessions', 'uiWorkspace', 'uiSession', 'uiSession.sessionStatus'],
      apply(ctx, config) {
        if (typeof Notification === 'undefined') return

        const status = ctx.uiSession.sessionStatus
        const sessions = ctx.sessions
        const list = sessions.list

        /** One live notification per Session, so nothing ever stacks. */
        const notes = new Map()
        /** Live Session references, held only while that Session runs. */
        const cues = new Map()
        /** Last turn whose terminal outcome was already processed, per Session. */
        const handled = new Map()
        /** Whether the current watching interval began before this page was watching it. */
        const preexisting = new Map()
        /** Grace timer and the pending-interaction key it waits on. */
        const timers = new Map()
        /** Last observed running state per Session. */
        const running = new Map()
        let viewed
        let stopped = false

        /**
         * The application's active language at decision time. `ctx.get` reads the locale
         * service without making it a hard dependency, so a host without one still notifies.
         * @returns 'zh' or 'en'.
         */
        const lang = () => {
          try {
            return languageOf(ctx.get('locale')?.getLocale?.())
          } catch {
            return 'en'
          }
        }

        /** One piece of notification copy in the active language. */
        const say = (key) => TEXT[lang()][key]

        /** Live configuration reads: an edit applies to the very next decision. */
        const silentNow = () => readValue(config?.silentWhenFocused, true) !== false
        const graceNow = () => {
          const value = Number(readValue(config?.graceMs, 1200))
          return Number.isFinite(value) ? Math.min(60000, Math.max(0, value)) : 1200
        }

        const titleOf = (id) => {
          const row = list.getSnapshot()?.byId?.[id]
          const title = row?.displayTitle
          return typeof title === 'string' && title !== '' ? title : say('session')
        }

        const closeNote = (id, kinds) => {
          const note = notes.get(id)
          if (note === undefined) return
          if (kinds !== undefined && !kinds.includes(note.kind)) return
          notes.delete(id)
          try {
            note.notification.close()
          } catch {
            // A notification the system already withdrew needs no second close.
          }
        }

        const show = (id, kind, label, body) => {
          if (stopped) return
          if (silentNow() && document.hasFocus()) return
          closeNote(id)
          let notification
          try {
            const title = `${titleOf(id)} · ${label}`
            notification = body === '' ? new Notification(title) : new Notification(title, { body })
          } catch {
            return
          }
          const note = { notification, kind }
          notes.set(id, note)
          notification.onclose = () => {
            if (notes.get(id) === note) notes.delete(id)
          }
          notification.onclick = () => {
            if (notes.get(id) === note) notes.delete(id)
            try {
              notification.close()
            } catch {
              // Clicking a notification the system already retired is not an error.
            }
            try {
              window.focus()
            } catch {
              // A renderer that refuses focus still proceeds to open the Session.
            }
            try {
              ctx.uiWorkspace.openSession(id)
            } catch {
              // An archived or vanished Session simply does not open.
            }
          }
        }

        const announceTurn = (id, value) => {
          const label = value.kind === 'error'
            ? say('failed')
            : value.kind === 'max-tokens'
              ? say('limit')
              : say('finished')
          show(id, 'turn', label, typeof value.body === 'string' ? value.body : '')
        }

        /**
         * Read one retained Session's cue and announce a terminal turn not yet handled.
         * A first reading only establishes the baseline, so nothing that ended before this
         * page started watching can notify, and an in-progress turn never advances it.
         */
        const readCue = (id) => {
          const entry = cues.get(id)
          if (entry === undefined) return
          let value
          try {
            value = entry.face.getSnapshot()
          } catch {
            return
          }
          if (value === null || typeof value !== 'object') return
          const turn = typeof value.turn === 'number' ? value.turn : -1
          const terminal = value.kind !== 'stopped'
          const previous = handled.get(id)
          if (previous === undefined) {
            // A first reading only establishes the baseline. `preexisting` stays untouched:
            // the Session may already be mid-turn while the projection still shows the
            // previous turn's terminal value, and that in-flight turn must stay excused.
            handled.set(id, terminal ? turn : turn - 1)
            return
          }
          if (turn <= previous) return
          if (!terminal) return
          handled.set(id, turn)
          // Excuse exactly the turn that was already running when watching began. Later
          // turns started while this page watched, even if `running` never went false.
          const excused = preexisting.get(id) === true
          preexisting.delete(id)
          if (excused) return
          if (value.notify !== true) return
          announceTurn(id, value)
        }

        /** Cancel a pending settle timer on one watching entry. */
        const cancelSettle = (entry) => {
          if (entry.settle === undefined) return
          clearTimeout(entry.settle)
          entry.settle = undefined
        }

        const startWatching = (id, fresh) => {
          if (stopped) return
          const existing = cues.get(id)
          if (existing !== undefined) {
            // Running again inside the settle window keeps the reference it still holds.
            cancelSettle(existing)
            return
          }
          let reference
          try {
            reference = sessions.retain(id, { source: 'dsh-cue', connection: true })
          } catch {
            return
          }
          let face
          try {
            face = reference.binding.session.projections.faceOf(CUE)
          } catch {
            try {
              reference.release()
            } catch {
              // Releasing a reference that never opened is harmless.
            }
            return
          }
          preexisting.set(id, fresh !== true)
          const unsubscribe = face.subscribe(() => {
            readCue(id)
          })
          cues.set(id, { reference, face, unsubscribe, settle: undefined })
          readCue(id)
        }

        const stopWatching = (id, delay) => {
          const entry = cues.get(id)
          if (entry === undefined) return
          if (delay > 0) {
            // One settle window per watching interval. A repeated reconcile must not stack
            // a second timer that could release a reference a later interval now owns.
            if (entry.settle !== undefined) return
            entry.settle = setTimeout(() => {
              entry.settle = undefined
              if (stopped) return
              // A turn that starts again inside the settle window keeps the reference.
              if (running.get(id) === true) return
              stopWatching(id, 0)
            }, delay)
            return
          }
          if (cues.get(id) !== entry) return
          cancelSettle(entry)
          cues.delete(id)
          preexisting.delete(id)
          try {
            entry.unsubscribe()
          } catch {
            // A subscription whose store already closed needs no unsubscribe.
          }
          try {
            entry.reference.release()
          } catch {
            // Releasing twice is refused by the service; treat it as already released.
          }
        }

        const disarm = (id) => {
          const armed = timers.get(id)
          if (armed === undefined) return
          clearTimeout(armed.timer)
          timers.delete(id)
        }

        /** Arm the grace window; a request handled inside it never becomes a notification. */
        const arm = (id, key) => {
          disarm(id)
          const timer = setTimeout(() => {
            timers.delete(id)
            if (stopped) return
            const live = status.getSnapshot()?.get(id)?.pendingInteraction
            if (live === undefined || live === null || live.key !== key) return
            // The request outlived the grace window and is about to be announced. Keep a
            // marker without a timer, so a later status change for another Session cannot
            // arm the same pending request again and replace its existing notification.
            timers.set(id, { key, timer: null })
            const note = live.kind === 'approval' ? 'approval' : 'question'
            let body = ''
            if (live.kind === 'approval') {
              body = typeof live.toolName === 'string' ? live.toolName : ''
            } else if (live.kind !== 'plan-review') {
              // A plan review's header repeats the notification title, so it carries no body.
              const header = live.questions?.[0]?.header
              body = typeof header === 'string' ? header : ''
            }
            const label = live.kind === 'approval'
              ? say('approval')
              : live.kind === 'plan-review'
                ? say('review')
                : say('question')
            show(id, note, label, body)
          }, graceNow())
          timers.set(id, { key, timer })
        }

        const reconcile = () => {
          if (stopped) return
          const snapshot = status.getSnapshot()
          if (snapshot === undefined) return
          for (const [id, state] of snapshot) {
            const isRunning = state.running === true
            const wasRunning = running.get(id)
            running.set(id, isRunning)
            if (isRunning) {
              // A turn this page watched start is ours to announce; work already running
              // when the page starts is not.
              startWatching(id, wasRunning === false)
            } else if (cues.has(id)) {
              // Let the closing turn's projection frame land before releasing the reference.
              stopWatching(id, SETTLE_MS)
            }
            const interaction = state.pendingInteraction
            const key = interaction?.key ?? null
            const armed = timers.get(id)
            if (key !== null) {
              if (armed?.key !== key) arm(id, key)
            } else {
              disarm(id)
              closeNote(id, PENDING)
            }
          }
          for (const id of [...running.keys()]) {
            if (snapshot.has(id)) continue
            running.delete(id)
            handled.delete(id)
            stopWatching(id, 0)
            disarm(id)
            closeNote(id)
          }
        }

        const currentSessionId = () => {
          const byId = list.getSnapshot()?.byId
          if (byId === undefined) return undefined
          for (const row of Object.values(byId)) {
            if ((row?.retainedBy?.mainView ?? 0) > 0) return row.id
          }
          return undefined
        }

        /** Close only what belongs to the Session the user is now looking at. */
        const withdrawViewed = () => {
          const id = currentSessionId()
          if (id !== undefined) closeNote(id)
        }

        const onListChange = () => {
          const id = currentSessionId()
          if (id === viewed) return
          viewed = id
          if (id !== undefined) closeNote(id)
        }

        ctx.effect(() => {
          const unsubscribeStatus = status.subscribe(reconcile)
          const unsubscribeList = list.subscribe(onListChange)
          window.addEventListener('focus', withdrawViewed)
          // A new connection generation invalidates every held reference; decide again from
          // the fresh baselines instead of reading dead projections.
          const offReset = ctx.on('connection/reset', () => {
            for (const id of [...cues.keys()]) stopWatching(id, 0)
            running.clear()
            reconcile()
          })
          viewed = currentSessionId()
          reconcile()
          return () => {
            stopped = true
            if (typeof offReset === 'function') offReset()
            unsubscribeStatus()
            unsubscribeList()
            window.removeEventListener('focus', withdrawViewed)
            for (const id of [...timers.keys()]) disarm(id)
            for (const id of [...cues.keys()]) stopWatching(id, 0)
            for (const id of [...notes.keys()]) closeNote(id)
            handled.clear()
            running.clear()
            preexisting.clear()
            viewed = undefined
          }
        }, 'dsh-cue: notification dispatch')

        // The configuration form is optional: a slot-contract change may cost this page,
        // never the notifications above. Its failures stay contained here.
        ctx.inject(['slots', 'locale'], (scope) => {
          try {
            const RowConfig = buildRowConfig(scope.locale)
            scope.effect(() => scope.slots.inject('plugins.row.config', () => scope.slots.register({
              name: 'plugins.row.config',
              key: ROW_KEY,
            }, RowConfig)), 'dsh-cue: row configuration')
          } catch {
            // Without the form the plugin keeps notifying; configuration stays in the profile patch.
          }
        })
      },
    }
  },
})
