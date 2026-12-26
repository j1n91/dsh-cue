/**
 * Render the four README cover images (zh/en x light/dark) and the two DSH plugin detail
 * cards (zh/en) with zero npm dependencies.
 *
 * Design principles:
 *   - Clarity over spectacle: flat neutral surfaces, crisp hairlines, disciplined spacing,
 *     and direct product artifacts (real notification banners + real four-option Settings
 *     surface matching client.js verbatim). No fake window chrome, traffic lights, menu
 *     bars, glowing gradients, or marketing pills.
 *   - Local open-source typography only: Inter Variable (Latin), Source Han Sans SC VF
 *     (Simplified Chinese), and JetBrainsMono Nerd Font Mono (code/numbers).
 *   - Detail cards (640x300) omit the plugin title and slogan DSH already renders above
 *     the image, focusing on the four settings, two realistic notifications, when alerts
 *     fire, and the click-to-open / one-per-session behavior.
 *
 * Chrome renders a 1280x680 logical cover at deviceScaleFactor 2 (2560x1360 physical pixels).
 * Detail cards render at 640x300 logical pixels with deviceScaleFactor 2 (1280x600 physical
 * pixels), compress that 2x render to a high-quality WebP, and wrap the unchanged WebP as a
 * base64 data URL in a self-contained 640x300 SVG. All six exports use lossy high-quality
 * WebP (-q 92 -m 6 -sharp_yuv).
 *
 * Usage: node scripts/render-covers.mjs
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const CWEBP = ['/opt/homebrew/bin/cwebp', '/usr/local/bin/cwebp'].find((bin) => fs.existsSync(bin)) ?? 'cwebp'
const WIDTH = 1280
const HEIGHT = 680
const DETAIL_WIDTH = 640
const DETAIL_HEIGHT = 300
const SCALE = 2
const NL = String.fromCharCode(10)

const RAW_ICON = fs.readFileSync(path.join(ROOT, 'icon.svg'), 'utf8').trim()
const iconAt = (size) => RAW_ICON
  .replace('width="36" height="36"', 'width="' + size + '" height="' + size + '"')

const HOST_GLYPH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M7.5 8.5L11.5 12L7.5 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 15.5H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.55"/></svg>'
const HOST_GLYPH_SM = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M7.5 8.5L11.5 12L7.5 15.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 15.5H17" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-opacity="0.55"/></svg>'

const CHECK_GLYPH = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.3L6.6 11.4L12.5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const CHECK_GLYPH_SM = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.3L6.6 11.4L12.5 5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const COVER_COPY = {
  zh: {
    htmlLang: 'zh-CN',
    pkg: 'dsh-cue',
    eyebrow: 'DeepSeek Harness Desktop · macOS',
    headline: '原生系统通知，<br>不加界面。',
    subhead: '回合结束、出错，或等你确认、回答、评审时发一条通知。<br>点击直达对应会话；所有设置都在详情页里。',
    notifSectionLabel: 'macOS 原生通知示例',
    notifRule: '点击通知直达会话 · 一会话仅留一条',
    settingsSectionLabel: '插件 → 原生通知 → 设置',
    settingsCount: '4 项设置',
    rows: [
      ['窗口聚焦时保持安静', '窗口在前台时跳过通知，不打断正在看的你。', 'switch', true],
      ['授权与提问的延迟（毫秒）', '等待这么久仍未处理才提醒；期间已被放行或回答的绝不出现。', 'value', '1200'],
      ['也通知子代理会话', '子代理通常是短暂的后台工作，默认不打扰。', 'switch', false],
      ['附带回复摘要', '正文附带最后一段回复的纯文本摘要。', 'switch', true],
    ],
    testButton: '发送测试通知',
    testStatus: '已发送测试通知',
    notifications: [
      ['回合结束 · 已完成 / 输出达上限 / 出错', '重构导出模块 · 已完成', '现在', '流式写入已拆出，全部测试通过，公开接口未变。'],
      ['等待交互 · 等待确认 / 等待回答 / 方案待评审', '依赖升级 · 等待回答', '1 分钟前', '是否连同主版本一并升级？'],
    ],
  },
  en: {
    htmlLang: 'en',
    pkg: 'dsh-cue',
    eyebrow: 'DeepSeek Harness Desktop · macOS',
    headline: 'Native macOS notifications.<br>No extra UI.',
    subhead: 'Notifies when a turn finishes, fails, or waits for your input.<br>Click to open that session; tune four options in Settings.',
    notifSectionLabel: 'macOS notifications',
    notifRule: 'Click to open session · Max 1 per session',
    settingsSectionLabel: 'Plugins → Native notifications → Settings',
    settingsCount: '4 options',
    rows: [
      ['Stay quiet while focused', 'Skip notifications while the window is in front.', 'switch', true],
      ['Approval and question delay (ms)', 'Wait this long before notifying; anything handled inside it never appears.', 'value', '1200'],
      ['Notify for subagent sessions', 'Subagent work is usually short background work, silent by default.', 'switch', false],
      ['Include a reply excerpt', 'Attach a plain-text excerpt of the last reply to the body.', 'switch', true],
    ],
    testButton: 'Send test notification',
    testStatus: 'Test notification sent',
    notifications: [
      ['Turn outcome · Finished / Output limit / Failed', 'Refactor export module · Finished', 'now', 'Writer split out; all tests pass; API unchanged.'],
      ['Waiting on you · Approval / Answer / Plan review', 'Upgrade dependencies · Answer needed', '1m ago', 'Include major version bumps?'],
    ],
  },
}

/** Compact 640x300 DSH plugin-detail cards; DSH renders icon, title, and summary above. */
const DETAIL_COPY = {
  zh: {
    htmlLang: 'zh-CN',
    settingsHeader: '详情页 · 设置',
    settingsPkg: 'dsh-cue',
    rows: [
      ['窗口聚焦时保持安静', 'switch', true],
      ['授权与提问的延迟（毫秒）', 'value', '1200'],
      ['也通知子代理会话', 'switch', false],
      ['附带回复摘要', 'switch', true],
    ],
    testButton: '发送测试通知',
    testStatus: '已发送测试通知',
    notifications: [
      ['回合结束（完成 · 达上限 · 出错）', '重构导出模块 · 已完成', '现在', '流式写入已拆出，全部测试通过。'],
      ['等待交互（确认 · 回答 · 评审）', '依赖升级 · 等待回答', '1 分钟前', '是否连同主版本一并升级？'],
    ],
    footerHint: '点击通知直达会话 · 一会话仅留一条',
  },
  en: {
    htmlLang: 'en',
    settingsHeader: 'Detail · Settings',
    settingsPkg: 'dsh-cue',
    rows: [
      ['Stay quiet while focused', 'switch', true],
      ['Approval and question delay (ms)', 'value', '1200'],
      ['Notify for subagent sessions', 'switch', false],
      ['Include a reply excerpt', 'switch', true],
    ],
    testButton: 'Send test notification',
    testStatus: 'Test notification sent',
    notifications: [
      ['Turn outcome (Finished · Limit · Failed)', 'Refactor module · Finished', 'now', 'Writer split out; all tests pass.'],
      ['Waiting on you (Approval · Answer · Review)', 'Upgrade deps · Answer needed', '1m ago', 'Include major version bumps?'],
    ],
    footerHint: 'Click to open session · Max 1 per session',
  },
}

const COVER_STYLE = `
:root {
  --font-sans: "Inter Variable", "Source Han Sans SC VF", sans-serif;
  --font-mono: "JetBrainsMono Nerd Font Mono", "Source Han Sans SC VF", monospace;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  width: 1280px;
  height: 680px;
  overflow: hidden;
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

.stage {
  position: relative;
  width: 1280px;
  height: 680px;
  padding: 52px 60px;
  display: grid;
  grid-template-columns: 524px 1fr;
  gap: 52px;
  align-items: center;
  background: var(--canvas);
  color: var(--ink);
  user-select: none;
}

.stage[data-theme="light"] {
  --canvas: #eff1f5;
  --rule: #d9dde5;
  --surface: #ffffff;
  --surface-subtle: #f7f8fa;
  --tile-bg: #f1f3f6;
  --tile-border: #dde1e8;
  --tile-fg: #262c36;
  --border: #d5dae2;
  --divider: #e9ecf1;
  --ink: #12151b;
  --ink-secondary: #434b59;
  --ink-muted: #5a6474;
  --accent: #4d6bfe;
  --toggle-off: #c8ced8;
  --input-bg: #f9fafb;
  --input-border: #ccd2dc;
  --btn-bg: #ffffff;
  --btn-border: #c8cfd9;
  --btn-text: #161a22;
  --success: #166534;
  --shadow-card: 0 1px 2px rgba(16, 24, 40, 0.05), 0 4px 12px -6px rgba(16, 24, 40, 0.08);
  --shadow-notif: 0 1px 2px rgba(16, 24, 40, 0.06), 0 6px 16px -8px rgba(16, 24, 40, 0.11);
}

.stage[data-theme="dark"] {
  --canvas: #0e1014;
  --rule: #252b36;
  --surface: #181c23;
  --surface-subtle: #13161c;
  --tile-bg: #232832;
  --tile-border: #333a48;
  --tile-fg: #dfe4ec;
  --border: #2e3440;
  --divider: #232833;
  --ink: #f2f4f7;
  --ink-secondary: #abb4c2;
  --ink-muted: #8c96a6;
  --accent: #5b77ff;
  --toggle-off: #3a4251;
  --input-bg: #111419;
  --input-border: #363e4c;
  --btn-bg: #21262f;
  --btn-border: #38404e;
  --btn-text: #eef0f4;
  --success: #6ee7a0;
  --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.40), 0 6px 18px -8px rgba(0, 0, 0, 0.55);
  --shadow-notif: 0 1px 2px rgba(0, 0, 0, 0.45), 0 8px 20px -10px rgba(0, 0, 0, 0.60);
}

/* Subtle vertical guide separating overview copy from live product artifacts */
.col-rule {
  position: absolute;
  left: 610px;
  top: 56px;
  bottom: 56px;
  width: 1px;
  background: var(--rule);
}

/* LEFT COLUMN: concise identity, plain-spoken title and description */
.intro-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.brand-row {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 34px;
}

.brand-icon {
  width: 46px;
  height: 46px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.brand-name {
  font-family: var(--font-mono);
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.15;
  color: var(--ink);
}

.brand-eyebrow {
  font-size: 13px;
  font-weight: 400;
  line-height: 1.3;
  color: var(--ink-muted);
}

.headline {
  font-size: 50px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.16;
  color: var(--ink);
  margin-bottom: 22px;
  white-space: nowrap;
}

.stage[data-lang="en"] .headline {
  font-size: 40px;
  letter-spacing: -0.032em;
  line-height: 1.17;
}

.subhead {
  font-size: 16px;
  font-weight: 400;
  line-height: 1.65;
  letter-spacing: -0.005em;
  color: var(--ink-secondary);
  white-space: nowrap;
}

.stage[data-lang="en"] .subhead {
  font-size: 15.5px;
  line-height: 1.6;
}

/* RIGHT COLUMN: notification examples + real four-option Settings panel */
.artifacts-col {
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
}

.artifact-group {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.section-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 4px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
  white-space: nowrap;
}

.section-meta {
  font-size: 12px;
  font-weight: 400;
  color: var(--ink-muted);
  white-space: nowrap;
}

.section-meta.mono {
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.notif-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.notif-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.notif-trigger {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--ink-muted);
  line-height: 1.3;
  padding-left: 2px;
}

.notif-card {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 13px 16px;
  border-radius: 13px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-notif);
}

.host-tile {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: var(--tile-bg);
  border: 1px solid var(--tile-border);
  color: var(--tile-fg);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.notif-content {
  min-width: 0;
  flex: 1;
}

.notif-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.notif-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.012em;
  color: var(--ink);
  white-space: nowrap;
}

.notif-time {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--ink-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.notif-body {
  margin-top: 3px;
  font-size: 12.5px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--ink-secondary);
  white-space: nowrap;
}

/* Settings card matching client.js structure (4 rows + divider + test button) */
.settings-card {
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  padding: 4px 20px 14px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 11.5px 0;
}

.setting-row + .setting-row {
  border-top: 1px solid var(--divider);
}

.setting-text {
  min-width: 0;
  flex: 1;
}

.setting-title {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--ink);
  white-space: nowrap;
}

.setting-hint {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--ink-muted);
  white-space: nowrap;
}

.stage[data-lang="en"] .setting-hint {
  font-size: 10.5px;
}

.toggle {
  position: relative;
  width: 36px;
  height: 20px;
  border-radius: 10px;
  background: var(--toggle-off);
  flex-shrink: 0;
}

.toggle::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
}

.toggle.on {
  background: var(--accent);
}

.toggle.on::after {
  left: auto;
  right: 2px;
}

.num-input {
  width: 68px;
  height: 26px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--input-bg);
  border: 1px solid var(--input-border);
  color: var(--ink);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.settings-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 2px;
  padding-top: 12px;
  border-top: 1px solid var(--divider);
}

.btn-test {
  height: 28px;
  padding: 0 11px;
  border-radius: 6px;
  background: var(--btn-bg);
  border: 1px solid var(--btn-border);
  color: var(--btn-text);
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.test-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--success);
  white-space: nowrap;
}
`

const DETAIL_STYLE = `
:root {
  --font-sans: "Inter Variable", "Source Han Sans SC VF", sans-serif;
  --font-mono: "JetBrainsMono Nerd Font Mono", "Source Han Sans SC VF", monospace;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  width: 640px;
  height: 300px;
  overflow: hidden;
  background: transparent;
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

.detail-stage {
  width: 640px;
  height: 300px;
  padding: 16px;
  border-radius: 12px;
  background: #eff1f5;
  box-shadow: inset 0 0 0 1px #d9dde5;
  display: grid;
  grid-template-columns: 294px 1fr;
  gap: 16px;
  user-select: none;
}

/* LEFT: Clean four-option Settings panel matching client.js verbatim */
.settings-panel {
  height: 268px;
  padding: 12px 14px 11px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #d5dae2;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05), 0 4px 10px -6px rgba(16, 24, 40, 0.08);
  display: flex;
  flex-direction: column;
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 9px;
  border-bottom: 1px solid #e9ecf1;
}

.panel-title {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: #12151b;
  white-space: nowrap;
}

.panel-pkg {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 400;
  color: #5a6474;
  white-space: nowrap;
}

.panel-rows {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 41px;
}

.setting-row + .setting-row {
  border-top: 1px solid #e9ecf1;
}

.setting-label {
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: #181c24;
  white-space: nowrap;
}

.detail-toggle {
  position: relative;
  flex: none;
  width: 32px;
  height: 18px;
  border-radius: 9px;
  background: #c8ced8;
}

.detail-toggle::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.22);
}

.detail-toggle.on {
  background: #4d6bfe;
}

.detail-toggle.on::after {
  left: auto;
  right: 2px;
}

.detail-input {
  flex: none;
  width: 52px;
  height: 23px;
  padding: 0 6px;
  border-radius: 5px;
  background: #f9fafb;
  border: 1px solid #ccd2dc;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 500;
  color: #161a22;
  display: flex;
  align-items: center;
  justify-content: center;
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #e9ecf1;
}

.btn-test {
  height: 25px;
  padding: 0 9px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #c8cfd9;
  color: #161a22;
  font-size: 10.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.test-status {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  font-weight: 500;
  color: #166534;
  white-space: nowrap;
}

/* RIGHT: Two notification banners directly on the neutral canvas (no fake chrome) */
.notif-col {
  height: 268px;
  display: flex;
  flex-direction: column;
  padding: 2px 0 2px;
  min-width: 0;
}

.notif-stack {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 18px;
}

.notif-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.notif-trigger {
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.3;
  color: #535d6e;
  padding-left: 2px;
  white-space: nowrap;
}

.notification-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 13px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #d5dae2;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.06), 0 6px 14px -8px rgba(16, 24, 40, 0.11);
}

.host-tile {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #262c36;
  background: #f1f3f6;
  border: 1px solid #dde1e8;
}

.notification-content {
  min-width: 0;
  flex: 1;
}

.notification-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.notification-title {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.015em;
  color: #12151b;
  white-space: nowrap;
}

.notification-time {
  font-size: 10px;
  font-weight: 400;
  color: #646e7f;
  white-space: nowrap;
  flex-shrink: 0;
}

.notification-body {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.4;
  color: #434b59;
  white-space: nowrap;
}

.detail-caption {
  padding-top: 10px;
  border-top: 1px solid #d9dde5;
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.3;
  color: #535d6e;
  text-align: center;
  white-space: nowrap;
}
`

function coverHtml(lang, theme) {
  const copy = COVER_COPY[lang]
  const notifications = copy.notifications
    .map(([trigger, title, time, body]) => [
      '<div class="notif-item">',
      '  <div class="notif-trigger">' + trigger + '</div>',
      '  <article class="notif-card">',
      '    <div class="host-tile" aria-hidden="true">' + HOST_GLYPH + '</div>',
      '    <div class="notif-content">',
      '      <div class="notif-top"><div class="notif-title">' + title + '</div><span class="notif-time">' + time + '</span></div>',
      '      <div class="notif-body">' + body + '</div>',
      '    </div>',
      '  </article>',
      '</div>',
    ].join(NL))
    .join(NL)

  const rows = copy.rows
    .map(([title, hint, control, value]) => {
      const controlHtml = control === 'value'
        ? '<div class="num-input">' + value + '</div>'
        : '<div class="toggle' + (value === true ? ' on' : '') + '" aria-hidden="true"></div>'
      return [
        '<div class="setting-row">',
        '  <div class="setting-text">',
        '    <div class="setting-title">' + title + '</div>',
        '    <div class="setting-hint">' + hint + '</div>',
        '  </div>',
        '  ' + controlHtml,
        '</div>',
      ].join(NL)
    })
    .join(NL)

  return [
    '<!doctype html>',
    '<html lang="' + copy.htmlLang + '">',
    '<head><meta charset="utf-8"><style>' + COVER_STYLE + '</style></head>',
    '<body>',
    '<main class="stage" data-theme="' + theme + '" data-lang="' + lang + '">',
    '  <div class="col-rule" aria-hidden="true"></div>',
    '  <section class="intro-col">',
    '    <div class="brand-row">',
    '      <div class="brand-icon" aria-hidden="true">' + iconAt(26) + '</div>',
    '      <div class="brand-meta">',
    '        <span class="brand-name">' + copy.pkg + '</span>',
    '        <span class="brand-eyebrow">' + copy.eyebrow + '</span>',
    '      </div>',
    '    </div>',
    '    <h1 class="headline">' + copy.headline + '</h1>',
    '    <p class="subhead">' + copy.subhead + '</p>',
    '  </section>',
    '  <section class="artifacts-col">',
    '    <div class="artifact-group">',
    '      <div class="section-bar">',
    '        <span class="section-title">' + copy.notifSectionLabel + '</span>',
    '        <span class="section-meta">' + copy.notifRule + '</span>',
    '      </div>',
    '      <div class="notif-list">' + notifications + '</div>',
    '    </div>',
    '    <div class="artifact-group">',
    '      <div class="section-bar">',
    '        <span class="section-title">' + copy.settingsSectionLabel + '</span>',
    '        <span class="section-meta mono">' + copy.settingsCount + '</span>',
    '      </div>',
    '      <div class="settings-card">',
    '        ' + rows.replaceAll(NL, NL + '        '),
    '        <div class="settings-footer">',
    '          <div class="btn-test">' + copy.testButton + '</div>',
    '          <div class="test-status">' + CHECK_GLYPH + '<span>' + copy.testStatus + '</span></div>',
    '        </div>',
    '      </div>',
    '    </div>',
    '  </section>',
    '</main>',
    '</body>',
    '</html>',
  ].join(NL)
}

function detailHtml(lang) {
  const copy = DETAIL_COPY[lang]
  const rows = copy.rows
    .map(([label, control, value]) => {
      const controlHtml = control === 'value'
        ? '<div class="detail-input">' + value + '</div>'
        : '<div class="detail-toggle' + (value === true ? ' on' : '') + '" aria-hidden="true"></div>'
      return '<div class="setting-row"><span class="setting-label">' + label + '</span>' + controlHtml + '</div>'
    })
    .join(NL)

  const notifications = copy.notifications
    .map(([trigger, title, time, body]) => [
      '<div class="notif-item">',
      '  <div class="notif-trigger">' + trigger + '</div>',
      '  <article class="notification-card">',
      '    <div class="host-tile" aria-hidden="true">' + HOST_GLYPH_SM + '</div>',
      '    <div class="notification-content">',
      '      <div class="notification-top"><div class="notification-title">' + title + '</div><span class="notification-time">' + time + '</span></div>',
      '      <div class="notification-body">' + body + '</div>',
      '    </div>',
      '  </article>',
      '</div>',
    ].join(NL))
    .join(NL)

  return [
    '<!doctype html>',
    '<html lang="' + copy.htmlLang + '">',
    '<head><meta charset="utf-8"><style>' + DETAIL_STYLE + '</style></head>',
    '<body>',
    '<main class="detail-stage" data-lang="' + lang + '">',
    '  <section class="settings-panel" aria-label="' + copy.settingsHeader + '">',
    '    <div class="panel-head">',
    '      <span class="panel-title">' + copy.settingsHeader + '</span>',
    '      <span class="panel-pkg">' + copy.settingsPkg + '</span>',
    '    </div>',
    '    <div class="panel-rows">',
    '      ' + rows.replaceAll(NL, NL + '      '),
    '    </div>',
    '    <div class="panel-footer">',
    '      <div class="btn-test">' + copy.testButton + '</div>',
    '      <span class="test-status">' + CHECK_GLYPH_SM + '<span>' + copy.testStatus + '</span></span>',
    '    </div>',
    '  </section>',
    '  <section class="notif-col" aria-label="macOS notifications">',
    '    <div class="notif-stack">',
    '      ' + notifications.replaceAll(NL, NL + '      '),
    '    </div>',
    '    <div class="detail-caption">' + copy.footerHint + '</div>',
    '  </section>',
    '</main>',
    '</body>',
    '</html>',
  ].join(NL)
}

/** Wrap the 2x WebP render in the fixed 640x300 self-contained preview SVG. */
function detailSvg(webpPath) {
  const base64 = fs.readFileSync(webpPath).toString('base64')
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300" viewBox="0 0 640 300">',
    '  <rect width="640" height="300" rx="12" fill="#eff1f5"/>',
    '  <image width="640" height="300" href="data:image/webp;base64,' + base64 + '"/>',
    '</svg>',
    '',
  ].join(NL)
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-cue-cover-'))
const assets = path.join(ROOT, 'assets')
fs.mkdirSync(assets, { recursive: true })

function shoot(htmlPath, pngPath, width, height, transparent) {
  const args = [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--no-first-run', '--force-color-profile=srgb',
    '--force-device-scale-factor=' + SCALE,
    '--window-size=' + width + ',' + height,
    '--user-data-dir=' + path.join(tempDir, 'profile'),
  ]
  if (transparent) args.push('--default-background-color=00000000')
  args.push('--screenshot=' + pngPath, 'file://' + htmlPath)
  execFileSync(CHROME, args, { stdio: 'ignore' })
}

try {
  for (const lang of ['zh', 'en']) {
    for (const theme of ['light', 'dark']) {
      const htmlPath = path.join(tempDir, lang + '-' + theme + '.html')
      const pngPath = path.join(tempDir, lang + '-' + theme + '.png')
      const outPath = path.join(assets, 'cover-' + lang + '-' + theme + '.webp')
      fs.writeFileSync(htmlPath, coverHtml(lang, theme))
      shoot(htmlPath, pngPath, WIDTH, HEIGHT, false)
      execFileSync(CWEBP, ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', pngPath, '-o', outPath])
      process.stdout.write(path.relative(ROOT, outPath) + NL)
    }
  }

  for (const lang of ['zh', 'en']) {
    const htmlPath = path.join(tempDir, 'detail-' + lang + '.html')
    const pngPath = path.join(tempDir, 'detail-' + lang + '.png')
    const webpPath = path.join(tempDir, 'detail-' + lang + '.webp')
    const outPath = path.join(ROOT, 'docs', lang === 'zh' ? 'preview.zh.svg' : 'preview.svg')
    fs.writeFileSync(htmlPath, detailHtml(lang))
    shoot(htmlPath, pngPath, DETAIL_WIDTH, DETAIL_HEIGHT, true)
    execFileSync(CWEBP, ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', pngPath, '-o', webpPath])
    fs.writeFileSync(outPath, detailSvg(webpPath))
    process.stdout.write(path.relative(ROOT, outPath) + NL)
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true })
}
