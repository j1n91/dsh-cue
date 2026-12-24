/**
 * dsh-cue Client half.
 *
 * The notification logic decides nothing about the turn: it reads finished values (the cue
 * projection the Session list carries for turn outcomes, the shared pending-interaction
 * table for approvals and questions), then dispatches, silences, withdraws, and opens. Its
 * timers are the grace window a pending request must outlive and a short deferred check for
 * a missing projection after a Session leaves running.
 *
 * The configuration form is a separate, optional contribution to the Plugins page's
 * `plugins.bundle.config` slot. It is installed through `ctx.inject`, so a future slot-contract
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
    /** Delay before a missing cue is treated as a projection-contract failure. */
    const MISSING_PROJECTION_DELAY = 500
    /** Pending-interaction kinds this plugin may hold a notification for. */
    const PENDING = ['approval', 'question']
    /** The Plugins page's bundle-configuration key: the package name, which is also the row id. */
    const ROW_KEY = 'dsh-cue'

    /**
     * A tiny external store for view-local state that React reads through
     * `useSyncExternalStore`: the row form's test-notification feedback and the shared
     * projection-missing diagnosis.
     */
    const createStore = (initial) => {
      let value = initial
      const listeners = new Set()
      return {
        get: () => value,
        set: (next) => {
          if (next === value) return
          value = next
          for (const listener of [...listeners]) listener()
        },
        subscribe: (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      }
    }

    /** A subscription that never fires: the page-owned form has no observable of its own. */
    const noopSubscribe = () => () => {}

    /** Whether the renderer identifies itself as macOS; unknown platforms stay quiet. */
    const onMac = () => {
      if (typeof navigator === 'undefined') return true
      const platform = `${navigator.userAgentData?.platform ?? ''} ${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`
      return platform.trim() === '' || /mac/i.test(platform)
    }

    /**
     * Read one synced configuration value. The browser face receives the same `Volatile`
     * references the Host uses, so a field may be a reference object rather than a value.
     * Reads happen on demand, never once at startup, so a live edit applies to the next
     * read; `graceMs` is captured when a pending request arms its timer.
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
        testNotification: '发送测试通知',
        testSent: '已发送测试通知',
        testDenied: '通知权限被系统拒绝，请在系统设置中允许 DeepSeek Harness 发送通知',
        testUnsupported: '当前环境不支持系统通知',
        testFailed: '测试通知发送失败',
        testPending: '正在请求通知权限…',
        testTitle: 'dsh-cue 测试通知',
        testBody: '看到这条通知，说明系统通知权限与发送通道正常。',
        projectionMissing: '未在会话列表中收到 dshCue 投影值，通知可能不会触发；可能受 DSH 版本变更影响。',
        platformNote: '当前仅在 macOS 上验证，Windows / Linux 下的行为未实测。',
      },
      en: {
        silentWhenFocused: ['Stay quiet while focused', 'Skip notifications while the window is in front.'],
        graceMs: ['Approval and question delay (ms)', 'Wait this long before notifying; anything handled inside it never appears.'],
        notifySubagents: ['Notify for subagent sessions', 'Subagent work is usually short background work, silent by default.'],
        includeSummary: ['Include a reply excerpt', 'Attach a plain-text excerpt of the last reply to the body.'],
        testNotification: 'Send test notification',
        testSent: 'Test notification sent',
        testDenied: 'Notification permission was denied; allow DeepSeek Harness in System Settings',
        testUnsupported: 'System notifications are not supported in this environment',
        testFailed: 'Could not send the test notification',
        testPending: 'Requesting notification permission…',
        testTitle: 'dsh-cue test notification',
        testBody: 'If you can see this, system notification permission and delivery are working.',
        projectionMissing: 'No dshCue projection value is arriving in the Session list, so notifications may not fire. This may be caused by a DSH version change.',
        platformNote: 'Verified only on macOS; Windows and Linux behaviour is untested.',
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
     * @param diagnostics - the row-shared projection diagnosis store.
     * @param hostForm - the entry's shared configuration form, read through `configForms`.
     * @returns the component.
     */
    const buildRowConfig = (locale, diagnostics, hostForm) => {
      const React = require('react')
      const h = React.createElement
      const testStatus = createStore('')

      /** Follow the application's active language; the snapshot is stable between changes. */
      const useActiveLocale = () => React.useSyncExternalStore(
        (listener) => locale.subscribe(listener),
        () => locale.getLocale(),
      )

      const listStyle = { display: 'grid', gap: '14px' }
      const pageStyle = { display: 'grid', gap: '14px' }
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
      const noteStyle = {
        margin: '0',
        fontSize: '12px',
        lineHeight: '1.5',
        color: 'var(--dsw-alias-label-secondary)',
      }
      const testRowStyle = {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        paddingTop: '12px',
        borderTop: '1px solid var(--dsw-alias-border-l1)',
      }
      const testButtonStyle = {
        height: '28px',
        padding: '0 10px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '13px',
        cursor: 'pointer',
      }
      const statusStyle = { fontSize: '12px', lineHeight: '1.5', color: 'var(--dsw-alias-label-secondary)' }

      /**
       * Render the four fields the Host exposes for this row.
       * @param props - the page supplies `view` and, for a page, the live form.
       * @returns the page's configuration body, or null for the summary seat.
       */
      return function RowConfig(props) {
        // Read the active language on every render and re-render when it switches.
        const snapshot = useActiveLocale()
        const words = COPY[languageOf(snapshot)]
        const projectionMissing = React.useSyncExternalStore(diagnostics.subscribe, diagnostics.get)
        const testState = React.useSyncExternalStore(testStatus.subscribe, testStatus.get)
        // The bundle seat passes no `form`; the entry's shared form arrives through configForms.
        const form = props?.form ?? hostForm
        // A shared form notifies on every accepted write; the page-owned one does not, and its
        // owner re-renders the seat instead.
        const formState = React.useSyncExternalStore(
          form?.subscribe ? (listener) => form.subscribe(listener) : noopSubscribe,
          form?.getSnapshot ? () => form.getSnapshot() : () => form?.state,
        )
        if (props?.view !== 'page' || form === undefined || form === null) return null
        const state = formState
        // An entry that has never been edited has no stored value; its schema defaults still
        // render, so a missing value is an empty configuration rather than an absent form.
        if (state?.status !== 'ready' || state.value === null) return null
        const values = state.value ?? {}
        const writable = state.writable !== false

        const commit = (field, value) => {
          try {
            // No fixed revision: the form chains rapid writes on its latest accepted
            // revision instead of rejecting the second write with a stale fence.
            void form.mutate([{ op: 'set', path: [field], value }]).catch(() => {})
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
            'aria-labelledby': `dsh-cue-${field}-label`,
            'aria-describedby': `dsh-cue-${field}-hint`,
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
          'aria-labelledby': `dsh-cue-${field}-label`,
          'aria-describedby': `dsh-cue-${field}-hint`,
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
            h('div', { id: `dsh-cue-${field}-label`, style: labelStyle }, words[field][0]),
            h('div', { id: `dsh-cue-${field}-hint`, style: hintStyle }, words[field][1]),
          ), control)
        })

        const sendTest = () => {
          if (testStatus.get() === 'pending') return
          if (typeof Notification === 'undefined' || typeof Notification !== 'function') {
            testStatus.set('unsupported')
            return
          }
          const deliver = () => {
            try {
              // This bypasses the dispatch rules on purpose: it checks the OS permission
              // and constructor path, separate from whether Host cues are arriving.
              new Notification(words.testTitle, { body: words.testBody })
              testStatus.set('sent')
            } catch {
              testStatus.set('failed')
            }
          }
          try {
            if (Notification.permission === 'granted') return deliver()
            if (Notification.permission === 'denied') return testStatus.set('denied')
            if (typeof Notification.requestPermission !== 'function') return testStatus.set('unsupported')
            testStatus.set('pending')
            Promise.resolve(Notification.requestPermission()).then((permission) => {
              if (permission === 'granted') deliver()
              else if (permission === 'denied') testStatus.set('denied')
              else testStatus.set('failed')
            }, () => testStatus.set('failed'))
          } catch {
            testStatus.set('failed')
          }
        }

        const statusText = testState === 'sent'
          ? words.testSent
          : testState === 'denied'
            ? words.testDenied
            : testState === 'unsupported'
              ? words.testUnsupported
              : testState === 'pending'
                ? words.testPending
                : testState === 'failed' ? words.testFailed : ''

        const sections = [h('div', { key: 'rows', style: listStyle }, rows)]
        if (projectionMissing) {
          sections.push(h('p', {
            key: 'projection-missing',
            role: 'status',
            'aria-live': 'polite',
            style: noteStyle,
          }, words.projectionMissing))
        }
        sections.push(h('div', { key: 'test', style: testRowStyle },
          h('button', {
            type: 'button',
            disabled: testState === 'pending',
            style: { ...testButtonStyle, opacity: testState === 'pending' ? 0.6 : 1 },
            onClick: sendTest,
          }, words.testNotification),
          h('span', {
            id: 'dsh-cue-test-status',
            role: 'status',
            'aria-live': 'polite',
            style: statusStyle,
          }, statusText),
        ))
        if (!onMac()) {
          sections.push(h('p', { key: 'platform-note', style: noteStyle }, words.platformNote))
        }
        return h('div', { style: pageStyle }, sections)
      }
    }

    return {
      inject: ['sessions', 'uiSession', 'uiSession:sessionStatus'],
      apply(ctx, config) {
        if (typeof Notification === 'undefined') return

        const diagnostics = createStore(false)
        let warnedMissingProjection = false

        const status = ctx.uiSession.sessionStatus
        const list = ctx.sessions.list

        /** One live notification per Session, so nothing ever stacks. */
        const notes = new Map()
        /** Last turn whose terminal outcome was already processed, per Session. */
        const handled = new Map()
        /** Whether the current running interval began before this page started watching. */
        const preexisting = new Map()
        /** Grace timer and the pending-interaction key it waits on. */
        const timers = new Map()
        /** Last observed running state per Session. */
        const running = new Map()
        let viewed
        let stopped = false
        /** Deferred checks for Sessions that left running while their cue is still missing. */
        const missingChecks = new Map()

        const reportMissingProjection = () => {
          diagnostics.set(true)
          if (warnedMissingProjection) return
          warnedMissingProjection = true
          try {
            console.warn('[dsh-cue] dshCue projection is missing from the Session list after a Session finished running; notifications may not fire. This may be caused by a DSH version change.')
          } catch {
            // A console that refuses writes must not affect notifications.
          }
        }

        const clearMissingProjection = () => {
          diagnostics.set(false)
          for (const timer of missingChecks.values()) clearTimeout(timer)
          missingChecks.clear()
        }

        /** Whether any Session row currently carries a cue, i.e. the projection path works. */
        const hasAnyCue = () => {
          const byId = list.getSnapshot()?.byId
          if (byId === undefined) return false
          return Object.values(byId).some((row) => row?.projectionValues?.[CUE] !== undefined)
        }

        /** Wait briefly before reporting, so a cue frame arriving just after running:false is not a false alarm. */
        const scheduleMissingProjectionCheck = (id) => {
          if (missingChecks.has(id)) return
          const timer = setTimeout(() => {
            missingChecks.delete(id)
            if (stopped) return
            const row = list.getSnapshot()?.byId?.[id]
            if (row === undefined) return
            if (row?.projectionValues?.[CUE] !== undefined || hasAnyCue()) {
              clearMissingProjection()
              return
            }
            reportMissingProjection()
          }, MISSING_PROJECTION_DELAY)
          missingChecks.set(id, timer)
        }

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
        const subagentsNow = () => readValue(config?.notifySubagents, false) === true
        const graceNow = () => {
          // Captured when a pending request is first observed. A timer that is already
          // waiting keeps the delay it was armed with; later edits affect new requests.
          const value = Number(readValue(config?.graceMs, 1200))
          return Number.isFinite(value) ? Math.min(60000, Math.max(0, value)) : 1200
        }

        const titleOf = (id) => {
          const row = list.getSnapshot()?.byId?.[id]
          const title = row?.displayTitle
          return typeof title === 'string' && title !== '' ? title : say('session')
        }

        /** Whether the Session's row marks it as a subagent. */
        const isSubagent = (id) => list.getSnapshot()?.byId?.[id]?.origin === 'subagent'

        /** Open a Session through the optional workspace service; clicking is never fatal. */
        const openSession = (id) => {
          const workspace = ctx.get('uiWorkspace')
          if (typeof workspace?.openSession !== 'function') return
          try {
            workspace.openSession(id)
          } catch {
            // An archived or vanished Session simply does not open.
          }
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
          // Turn outcomes arrive already filtered by the Host; pending interactions are
          // filtered here by the same subagent switch.
          if (kind !== 'turn' && subagentsNow() !== true && isSubagent(id)) return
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
            openSession(id)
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
         * Read one cue value from the Session list and announce a terminal turn not yet
         * handled. A first reading only establishes the baseline, so nothing that ended before
         * this page started watching can notify, and an in-progress turn never advances it.
         */
        const readCue = (id, value) => {
          if (value === null || typeof value !== 'object') return
          const turn = typeof value.turn === 'number' ? value.turn : -1
          const closed = value.closed === true
          const previous = handled.get(id)
          if (previous === undefined) {
            // A first reading only establishes the baseline. `preexisting` stays untouched:
            // the Session may already be mid-turn while the projection still shows the
            // previous turn's terminal value, and that in-flight turn must stay excused.
            handled.set(id, closed ? turn : turn - 1)
            return
          }
          if (turn <= previous) return
          if (!closed) return
          handled.set(id, turn)
          // Excuse exactly the turn that was already running when watching began. Later
          // turns started while this page watched, even if `running` never went false.
          const excused = preexisting.get(id) === true
          preexisting.delete(id)
          if (excused) return
          if (value.notify !== true) return
          announceTurn(id, value)
        }

        /** Scan the cue values the Session list carries for every Session. */
        const scanCues = () => {
          const byId = list.getSnapshot()?.byId
          if (byId === undefined) return
          let sawCue = false
          for (const [id, row] of Object.entries(byId)) {
            const cue = row?.projectionValues?.[CUE]
            if (cue !== undefined) {
              sawCue = true
              readCue(id, cue)
            }
          }
          // Seeing any cue proves the projection path is alive; clear any stale diagnosis
          // and cancel pending checks so the hint heals itself after a transient miss.
          if (sawCue) clearMissingProjection()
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
              // A session first seen running was already running when this page started
              // watching it; a session that was idle and starts now is ours to announce.
              if (wasRunning === undefined) preexisting.set(id, true)
              else if (wasRunning === false) preexisting.delete(id)
            } else if (wasRunning === true) {
              // A Session that just left running is a completed observation point. If its
              // row still carries no cue, confirm after a short delay; a cue frame that
              // arrives a few milliseconds late must not raise a permanent diagnosis.
              const row = list.getSnapshot()?.byId?.[id]
              if (row !== undefined && row?.projectionValues?.[CUE] === undefined) {
                scheduleMissingProjectionCheck(id)
              }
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
            preexisting.delete(id)
            const pendingCheck = missingChecks.get(id)
            if (pendingCheck !== undefined) {
              clearTimeout(pendingCheck)
              missingChecks.delete(id)
            }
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
          if (id !== viewed) {
            viewed = id
            if (id !== undefined) closeNote(id)
          }
          scanCues()
        }

        ctx.effect(() => {
          const unsubscribeStatus = status.subscribe(reconcile)
          const unsubscribeList = list.subscribe(onListChange)
          window.addEventListener('focus', withdrawViewed)
          // A connection reset opens a new generation and re-baselines the projection
          // stream, so `handled` is kept: terminal turns that arrive again must not be
          // announced twice. `running` and `preexisting` describe what this page has
          // observed live, not the socket; clearing `running` would make reconcile treat
          // a turn already in flight before the reset as preexisting and excuse its
          // completion. Reconcile and re-scan the current snapshots instead.
          const offReset = ctx.on('connection/reset', () => {
            reconcile()
            scanCues()
          })
          viewed = currentSessionId()
          reconcile()
          scanCues()
          return () => {
            stopped = true
            if (typeof offReset === 'function') offReset()
            unsubscribeStatus()
            unsubscribeList()
            window.removeEventListener('focus', withdrawViewed)
            for (const id of [...timers.keys()]) disarm(id)
            for (const timer of missingChecks.values()) clearTimeout(timer)
            missingChecks.clear()
            for (const id of [...notes.keys()]) closeNote(id)
            handled.clear()
            running.clear()
            preexisting.clear()
            viewed = undefined
          }
        }, 'dsh-cue: notification dispatch')

        // The configuration form is optional: a slot-contract change may cost this page,
        // never the notifications above. Its failures stay contained here.
        ctx.inject(['slots', 'locale', 'configForms'], (scope) => {
          try {
            const RowConfig = buildRowConfig(scope.locale, diagnostics, scope.configForms?.get?.(ROW_KEY))
            scope.effect(() => scope.slots.inject('plugins.bundle.config', () => scope.slots.register({
              name: 'plugins.bundle.config',
              key: ROW_KEY,
            }, RowConfig)), 'dsh-cue: bundle configuration')
          } catch {
            // Without the form the plugin keeps notifying; configuration stays in the profile patch.
          }
        })
      },
    }
  },
})
