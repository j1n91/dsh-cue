/**
 * Drives the real `client.js` in a `node:vm` sandbox.
 *
 * The Client half is a browser classic script that registers a factory on
 * `window.__ModuleLoader__`, so tests supply a fake loader, React-free context services,
 * virtual timers, and a fake `Notification`. No bundler, DOM, React, or dependency is
 * involved. The optional row form is installed through `ctx.inject` and needs React: pass
 * `options.react` to activate it, and the registered component is exposed as
 * `harness.rowConfig`. Without it the notification path is exercised alone.
 */

import fs from 'node:fs'
import vm from 'node:vm'

const CLIENT_SOURCE = new URL('../../client.js', import.meta.url)

/** Hard stop for runaway virtual timers. */
const MAX_TIMER_STEPS = 1000

/**
 * Build one isolated plugin instance.
 * @param {object} options - harness options.
 * @param {boolean} options.focus - whether the window reports focus at start.
 * @param {string} options.locale - the interface language id, such as `en` or `zh-CN`.
 * @param {number} options.graceMs - the configured grace window.
 * @param {{ createElement: Function, useSyncExternalStore: Function }} options.react - a React
 *   stub; when present the row form is installed and its component is exposed.
 * @returns the harness.
 */
export function createHarness(options = {}) {
  const state = {
    focus: options.focus === true,
    locale: options.locale ?? 'en',
    now: 0,
    timers: [],
    byId: {},
    status: new Map(),
    cues: new Map(),
    faces: new Map(),
    statusListeners: [],
    listListeners: [],
    windowListeners: {},
    resetListeners: [],
    opened: [],
    released: [],
    localeListeners: [],
    registered: [],
  }
  const notifications = []

  class Notification {
    constructor(title, notificationOptions) {
      this.title = title
      this.options = notificationOptions
      this.closed = false
      notifications.push(this)
    }

    close() {
      this.closed = true
    }
  }

  const statusStore = {
    getSnapshot: () => state.status,
    subscribe(listener) {
      state.statusListeners.push(listener)
      return () => {}
    },
  }

  const listStore = {
    getSnapshot: () => ({ byId: state.byId }),
    subscribe(listener) {
      state.listListeners.push(listener)
      return () => {}
    },
  }

  const localeService = {
    getLocale: () => ({ active: state.locale }),
    subscribe(listener) {
      state.localeListeners.push(listener)
      return () => {
        state.localeListeners = state.localeListeners.filter((entry) => entry !== listener)
      }
    },
  }

  const sessions = {
    list: listStore,
    retain(id) {
      const face = {
        listeners: [],
        getSnapshot: () => state.cues.get(id) ?? null,
        subscribe(listener) {
          this.listeners.push(listener)
          return () => {
            this.listeners = this.listeners.filter((entry) => entry !== listener)
          }
        },
      }
      state.faces.set(id, face)
      return {
        binding: { session: { projections: { faceOf: () => face } } },
        release() {
          state.released.push(id)
        },
      }
    },
  }

  const ctx = {
    effects: [],
    effect(fn) {
      const dispose = fn()
      ctx.effects.push(typeof dispose === 'function' ? dispose : () => {})
      return dispose
    },
    inject(_deps, setup) {
      // The row form requires React; without a stub these tests never activate it.
      if (options.react === undefined) return
      const scope = {
        locale: localeService,
        slots: {
          inject(_name, register) {
            return register()
          },
          register(definition, component) {
            state.registered.push({ definition, component })
            return () => {
              state.registered = state.registered.filter((entry) => entry.component !== component)
            }
          },
        },
        effect(fn) {
          const dispose = fn()
          ctx.effects.push(typeof dispose === 'function' ? dispose : () => {})
          return dispose
        },
      }
      setup(scope)
    },
    on(_name, listener) {
      state.resetListeners.push(listener)
      return () => {
        state.resetListeners = state.resetListeners.filter((entry) => entry !== listener)
      }
    },
    get(name) {
      return name === 'locale' ? localeService : undefined
    },
    uiSession: { sessionStatus: statusStore },
    sessions,
    uiWorkspace: {
      openSession(id) {
        state.opened.push(id)
      },
    },
  }

  let loaded
  const windowObj = {
    __ModuleLoader__: {
      load(module) {
        loaded = module
      },
    },
    addEventListener(name, listener) {
      state.windowListeners[name] = [...(state.windowListeners[name] ?? []), listener]
    },
    removeEventListener(name, listener) {
      state.windowListeners[name] = (state.windowListeners[name] ?? []).filter((entry) => entry !== listener)
    },
    focus() {},
  }

  const setTimeoutFake = (fn, ms) => {
    const timer = { fn, at: state.now + (Number(ms) || 0), dead: false }
    state.timers.push(timer)
    return timer
  }
  const clearTimeoutFake = (timer) => {
    if (timer !== null && typeof timer === 'object') timer.dead = true
  }

  const context = vm.createContext({
    window: windowObj,
    document: { hasFocus: () => state.focus },
    Notification,
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    console,
  })
  vm.runInContext(fs.readFileSync(CLIENT_SOURCE, 'utf8'), context, { filename: CLIENT_SOURCE.pathname })

  const module = loaded.factory((name) => {
    if (name === 'react' && options.react !== undefined) return options.react
    throw new Error(`the row form is out of scope for these tests: ${name}`)
  })
  module.apply(ctx, {
    silentWhenFocused: options.silentWhenFocused ?? true,
    graceMs: options.graceMs ?? 1200,
    notifySubagents: options.notifySubagents ?? false,
    includeSummary: options.includeSummary ?? true,
  })

  const notifyStatus = () => {
    for (const listener of [...state.statusListeners]) listener()
  }

  return {
    notifications,
    opened: state.opened,

    /** Sessions whose reference was released so far. */
    get released() {
      return state.released
    },

    /** Virtual timers still outstanding. */
    get pendingTimers() {
      return state.timers.filter((timer) => !timer.dead).length
    },

    /** Connection-reset listeners still bound. */
    get resetListeners() {
      return state.resetListeners.length
    },

    /** The row-configuration component, when a React stub installed it. */
    get rowConfig() {
      return state.registered[0]?.component
    },

    /** The slot definition the row form was registered under. */
    get rowRegistration() {
      return state.registered[0]?.definition
    },

    /** Register one Session row, optionally as the one in view. */
    addRow(id, title = id, mainView = 0) {
      state.byId[id] = { id, displayTitle: title, retainedBy: { mainView } }
    },

    /** Bring one Session into view, as opening it does. */
    viewSession(id) {
      for (const row of Object.values(state.byId)) row.retainedBy.mainView = row.id === id ? 1 : 0
      for (const listener of [...state.listListeners]) listener()
    },

    /** Replace the whole status snapshot and publish it. */
    publishStatus(entries) {
      state.status.clear()
      for (const [id, value] of entries) state.status.set(id, value)
      notifyStatus()
    },

    /** Merge entries into the status snapshot and publish it. */
    mergeStatus(entries) {
      for (const [id, value] of entries) state.status.set(id, value)
      notifyStatus()
    },

    /** Publish one retained Session's cue projection value. */
    publishCue(id, value) {
      state.cues.set(id, value)
      const face = state.faces.get(id)
      if (face === undefined) return
      for (const listener of [...face.listeners]) listener()
    },

    /** Switch the interface language seen by the plugin. */
    setLocale(locale) {
      state.locale = locale
      for (const listener of [...state.localeListeners]) listener()
    },

    /** Simulate the window losing or gaining focus. */
    focus(value = true) {
      state.focus = value
      if (value !== true) return
      for (const listener of [...(state.windowListeners.focus ?? [])]) listener()
    },

    /** Simulate a new connection generation. */
    resetConnection() {
      for (const listener of [...state.resetListeners]) listener()
    },

    /** Run every virtual timer due within the window, in order. */
    advance(ms) {
      const target = state.now + ms
      let steps = 0
      while (steps++ < MAX_TIMER_STEPS) {
        state.timers = state.timers.filter((timer) => !timer.dead)
        let next
        for (const timer of state.timers) {
          if (timer.at > target) continue
          if (next === undefined || timer.at < next.at) next = timer
        }
        if (next === undefined) break
        state.now = next.at
        state.timers = state.timers.filter((timer) => timer !== next)
        next.fn()
      }
      state.now = target
    },

    /** Dispose the plugin as unloading the row does. */
    dispose() {
      for (const dispose of [...ctx.effects]) dispose()
    },
  }
}
