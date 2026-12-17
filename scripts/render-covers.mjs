/**
 * Render the four README cover images (zh/en x light/dark) and the two DSH plugin detail
 * cards (zh/en) with zero npm dependencies.
 *
 * Visual language:
 *   - Cold alabaster / deep obsidian grounds with a single #4d6bfe accent.
 *   - README covers lead with a compact two-line headline on the left; the right side
 *     carries the two real product surfaces: native notification cards and the plugin's
 *     inline four-option settings card. Surfaces are separated by 1px hairlines, subtle
 *     tonal steps, and soft ambient shadows instead of decorative gradients.
 *   - Detail cards use the same sans-serif hierarchy and surface recipes on the fixed
 *     640x300 canvas. DSH already shows the plugin icon and package name above the image,
 *     so the card does not repeat them.
 *
 * Chrome renders a 1280x680 logical cover at deviceScaleFactor 2 (2560x1360 physical pixels).
 * Detail cards render at 640x300 logical pixels with deviceScaleFactor 2 (1280x600 physical
 * pixels), compress that 2x render to a high-quality WebP, and wrap the unchanged WebP as a
 * base64 data URL in a self-contained 640x300 SVG. DSH serves the SVG to an <img>, so the
 * fixed canvas never overflows the detail document while Retina displays stay sharp. Cover
 * files live under assets/, deliberately outside package.json's files whitelist; detail SVGs
 * live under docs/ beside their packaged DETAIL documents.
 *
 * All six exports use lossy high-quality WebP (-q 92 -m 6 -sharp_yuv).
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

const DETAIL_ARROW = '<svg width="26" height="16" viewBox="0 0 26 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1.5 8H24.5M18.5 2L24.5 8L18.5 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const COPY = {
  zh: {
    htmlLang: 'zh-CN',
    eyebrow: 'DeepSeek Harness · macOS',
    headline: '原生系统通知，<br>不加界面。',
    subhead: '会话结束或等你回应时，发一条 macOS 通知。<br>配置就在插件行内，不新增页面。',
    cardTitle: '原生通知',
    package: 'dsh-cue',
    rows: [
      ['窗口聚焦时保持安静', 'switch', true],
      ['授权与提问的延迟（毫秒）', 'value', '1200'],
      ['也通知子代理会话', 'switch', false],
      ['附带回复摘要', 'switch', true],
    ],
    testButton: '发送测试通知',
    testStatus: '已发送测试通知',
    notifications: [
      ['重构导出模块 · 已完成', '流式写入已拆出，全部测试通过，公开接口未变。'],
      ['依赖升级 · 等待回答', '是否连同主版本一并升级？'],
    ],
  },
  en: {
    htmlLang: 'en',
    eyebrow: 'DeepSeek Harness · macOS',
    headline: 'Native macOS alerts.<br>No extra UI.',
    subhead: 'One macOS notification when a turn finishes<br>or needs you. Settings live in the plugin row.',
    cardTitle: 'Native notifications',
    package: 'dsh-cue',
    rows: [
      ['Stay quiet while focused', 'switch', true],
      ['Approval and question delay (ms)', 'value', '1200'],
      ['Notify for subagent sessions', 'switch', false],
      ['Include a reply excerpt', 'switch', true],
    ],
    testButton: 'Send test notification',
    testStatus: 'Test notification sent',
    notifications: [
      ['Refactor export module · Finished', 'Writer split out; tests pass; API unchanged.'],
      ['Upgrade dependencies · Answer needed', 'Include major version bumps?'],
    ],
  },
}

/** Copy for the compact DSH plugin-detail cards; the page already supplies title and icon. */
const DETAIL_COPY = {
  zh: {
    htmlLang: 'zh-CN',
    title: '原生系统通知，不加界面。',
    subtitle: '回合结束或等你回应时，发一条 macOS 通知。',
    notificationTitle: '重构导出模块 · 已完成',
    notificationBody: '测试全部通过，公开接口未变。',
    settingsLabel: '行内四项配置',
    rows: [
      ['窗口聚焦时保持安静', 'switch', true],
      ['授权与提问的延迟（毫秒）', 'value', '1200'],
      ['也通知子代理会话', 'switch', false],
      ['附带回复摘要', 'switch', true],
    ],
    testButton: '发送测试通知',
    testStatus: '已发送测试通知',
  },
  en: {
    htmlLang: 'en',
    title: 'Native macOS alerts. No extra UI.',
    subtitle: 'One macOS notification when a turn finishes or needs you.',
    notificationTitle: 'Refactor module · Finished',
    notificationBody: 'Tests pass; no API changes.',
    settingsLabel: 'Four inline options',
    rows: [
      ['Stay quiet while focused', 'switch', true],
      ['Approval and question delay (ms)', 'value', '1200'],
      ['Notify for subagent sessions', 'switch', false],
      ['Include a reply excerpt', 'switch', true],
    ],
    testButton: 'Send test notification',
    testStatus: 'Test notification sent',
  },
}

const STYLE = `
:root {
  --font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", sans-serif;
  --font-text: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", sans-serif;
  --font-mono: "SF Mono", ui-monospace, Menlo, monospace;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  width: 1280px;
  height: 680px;
  overflow: hidden;
  font-family: var(--font-text);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

.stage {
  position: relative;
  width: 1280px;
  height: 680px;
  overflow: hidden;
  user-select: none;
}

.stage[data-theme="light"] {
  --bg-base: #f7f8fb;
  --bg-field:
    radial-gradient(760px 560px at 82% 16%, rgba(77, 107, 254, 0.075), transparent 68%),
    radial-gradient(620px 520px at 20% 100%, rgba(150, 170, 208, 0.13), transparent 70%),
    linear-gradient(180deg, #fbfbfd 0%, #f4f6fa 100%);

  --accent: #4d6bfe;
  --accent-soft: rgba(77, 107, 254, 0.075);
  --accent-border: rgba(77, 107, 254, 0.16);

  --text-primary: #191b20;
  --text-secondary: #4c5463;
  --text-muted: #6e7686;

  --card-bg: rgba(255, 255, 255, 0.88);
  --card-border: rgba(15, 23, 42, 0.08);
  --card-divider: rgba(15, 23, 42, 0.06);
  --card-shadow:
    0 28px 56px -28px rgba(20, 32, 64, 0.22),
    0 3px 10px -4px rgba(15, 23, 42, 0.05);

  --toggle-off: #d6dce7;
  --toggle-on: #4d6bfe;

  --input-bg: #ffffff;
  --input-border: rgba(15, 23, 42, 0.10);
  --btn-bg: #ffffff;
  --btn-border: rgba(15, 23, 42, 0.11);
  --btn-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  --btn-text: #1b1d22;

  --notif-bg: rgba(255, 255, 255, 0.74);
  --notif-border: rgba(15, 23, 42, 0.07);
  --notif-shadow:
    0 24px 48px -26px rgba(20, 32, 64, 0.24),
    0 3px 10px -4px rgba(15, 23, 42, 0.05);
  --notif-title: #16181d;
  --notif-body: #414958;

  --host-tile-bg: linear-gradient(180deg, #ffffff 0%, #eef2f9 100%);
  --host-tile-border: rgba(15, 23, 42, 0.08);
  --host-tile-fg: #3b4454;
}

.stage[data-theme="dark"] {
  --bg-base: #080a0f;
  --bg-field:
    radial-gradient(760px 560px at 82% 16%, rgba(77, 107, 254, 0.13), transparent 68%),
    radial-gradient(620px 520px at 20% 100%, rgba(58, 76, 112, 0.14), transparent 72%),
    linear-gradient(180deg, #0b0d13 0%, #07090d 100%);

  --accent: #4d6bfe;
  --accent-soft: rgba(77, 107, 254, 0.14);
  --accent-border: rgba(77, 107, 254, 0.24);

  --text-primary: #f3f5fa;
  --text-secondary: #aab4c6;
  --text-muted: #7f899c;

  --card-bg: rgba(17, 20, 28, 0.88);
  --card-border: rgba(255, 255, 255, 0.10);
  --card-divider: rgba(255, 255, 255, 0.07);
  --card-shadow:
    0 30px 64px -26px rgba(0, 0, 0, 0.78),
    0 4px 14px -6px rgba(0, 0, 0, 0.36);

  --toggle-off: #333c4c;
  --toggle-on: #4d6bfe;

  --input-bg: rgba(9, 12, 18, 0.62);
  --input-border: rgba(255, 255, 255, 0.11);
  --btn-bg: rgba(255, 255, 255, 0.055);
  --btn-border: rgba(255, 255, 255, 0.12);
  --btn-shadow: 0 1px 2px rgba(0, 0, 0, 0.24);
  --btn-text: #eef1f7;

  --notif-bg: rgba(26, 31, 43, 0.78);
  --notif-border: rgba(255, 255, 255, 0.12);
  --notif-shadow:
    0 26px 54px -24px rgba(0, 0, 0, 0.80),
    0 4px 12px -4px rgba(0, 0, 0, 0.35);
  --notif-title: #f5f7fb;
  --notif-body: #c8d1e0;

  --host-tile-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.06));
  --host-tile-border: rgba(255, 255, 255, 0.14);
  --host-tile-fg: #dce4f2;
}

.stage-bg {
  position: absolute;
  inset: 0;
  background-color: var(--bg-base);
  background-image: var(--bg-field);
}

/* LEFT COLUMN: brand, a decisive two-line headline, one supporting statement. */
.brand-col {
  position: absolute;
  left: 72px;
  top: 50%;
  transform: translateY(-50%);
  width: 500px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  z-index: 2;
}

.brand-top {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 38px;
}

.brand-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand-name {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.1;
  color: var(--text-primary);
}

.brand-eyebrow {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.35;
  letter-spacing: -0.005em;
  color: var(--text-muted);
}

.brand-headline {
  font-family: var(--font-display);
  font-size: 62px;
  font-weight: 600;
  letter-spacing: -0.045em;
  line-height: 1.08;
  color: var(--text-primary);
  margin-bottom: 24px;
  white-space: nowrap;
}

.stage[data-lang="en"] .brand-headline {
  font-size: 52px;
  line-height: 1.06;
  letter-spacing: -0.04em;
}

.brand-subhead {
  font-size: 18px;
  font-weight: 400;
  line-height: 1.55;
  letter-spacing: -0.012em;
  color: var(--text-secondary);
  white-space: nowrap;
}

/* RIGHT COLUMN: the two real product surfaces, separated by air. */
.notif-stack {
  position: absolute;
  right: 80px;
  top: 60px;
  width: 436px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  z-index: 4;
  font-family: var(--font-text);
}

.notif-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  min-height: 78px;
  border-radius: 20px;
  background: var(--notif-bg);
  border: 1px solid var(--notif-border);
  box-shadow: var(--notif-shadow);
  -webkit-backdrop-filter: blur(28px) saturate(150%);
  backdrop-filter: blur(28px) saturate(150%);
}

.host-tile {
  width: 38px;
  height: 38px;
  border-radius: 10.5px;
  background: var(--host-tile-bg);
  border: 1px solid var(--host-tile-border);
  color: var(--host-tile-fg);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.notif-content { min-width: 0; flex: 1; }

.notif-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.015em;
  color: var(--notif-title);
  white-space: nowrap;
}

.notif-body {
  margin-top: 3px;
  font-size: 13.5px;
  line-height: 1.4;
  letter-spacing: -0.006em;
  color: var(--notif-body);
  white-space: nowrap;
}

.settings-card {
  position: absolute;
  right: 80px;
  top: 282px;
  width: 568px;
  padding: 22px 24px 18px;
  border-radius: 24px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--card-shadow);
  -webkit-backdrop-filter: blur(24px) saturate(140%);
  backdrop-filter: blur(24px) saturate(140%);
  z-index: 2;
  font-family: var(--font-text);
}

.settings-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--card-divider);
}

.plugin-icon-slot {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.settings-header-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--text-primary);
}

.settings-header-sub {
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.3;
  color: var(--text-muted);
  margin-top: 2px;
}

.settings-list { padding: 4px 0 2px; }

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 0;
}

.setting-row + .setting-row { border-top: 1px solid var(--card-divider); }

.setting-title {
  font-size: 14.5px;
  font-weight: 500;
  line-height: 1.35;
  letter-spacing: -0.008em;
  color: var(--text-primary);
  white-space: nowrap;
}

.toggle {
  position: relative;
  width: 40px;
  height: 23px;
  border-radius: 999px;
  background: var(--toggle-off);
  flex-shrink: 0;
}

.toggle::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2.5px rgba(0, 0, 0, 0.22);
}

.toggle.on { background: var(--toggle-on); }

.toggle.on::after {
  left: auto;
  right: 2px;
}

.num-pill {
  min-width: 68px;
  height: 28px;
  padding: 0 11px;
  border-radius: 8px;
  background: var(--input-bg);
  border: 1px solid var(--input-border);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.settings-footer {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--card-divider);
}

.btn-capsule {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--btn-bg);
  border: 1px solid var(--btn-border);
  box-shadow: var(--btn-shadow);
  color: var(--btn-text);
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.test-status {
  font-size: 12.5px;
  color: var(--text-muted);
  white-space: nowrap;
}
`

const DETAIL_STYLE = `
:root {
  --detail-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", sans-serif;
  --detail-mono: "SF Mono", ui-monospace, Menlo, monospace;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  width: 640px;
  height: 300px;
  overflow: hidden;
  background: transparent;
  font-family: var(--detail-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

.detail-stage {
  position: relative;
  width: 640px;
  height: 300px;
  overflow: hidden;
  border-radius: 16px;
  background:
    radial-gradient(420px 260px at 86% 0%, rgba(77, 107, 254, 0.07), transparent 72%),
    linear-gradient(180deg, #f8f9fc 0%, #f1f3f8 100%);
  box-shadow: inset 0 0 0 1px rgba(22, 30, 48, 0.045);
  user-select: none;
}

.detail-header {
  position: absolute;
  left: 30px;
  top: 24px;
  right: 30px;
}

.detail-title {
  font-family: var(--detail-sans);
  font-size: 26px;
  font-weight: 600;
  line-height: 32px;
  letter-spacing: -0.035em;
  color: #171a21;
  white-space: nowrap;
}

.detail[data-lang="en"] .detail-title {
  font-size: 25px;
  letter-spacing: -0.035em;
}

.detail-subtitle {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 17px;
  letter-spacing: -0.005em;
  color: #5b6373;
  white-space: nowrap;
}

.detail-body {
  position: absolute;
  left: 30px;
  right: 30px;
  top: 88px;
  bottom: 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.settings-panel {
  flex: none;
  width: 286px;
  padding: 10px 12px 9px;
  border-radius: 15px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.07);
  box-shadow:
    0 22px 40px -28px rgba(20, 32, 64, 0.30),
    0 2px 6px -2px rgba(15, 23, 42, 0.05);
  display: flex;
  flex-direction: column;
}

.settings-heading {
  font-size: 10.5px;
  font-weight: 600;
  line-height: 13px;
  letter-spacing: 0.005em;
  color: #727b8c;
  margin-bottom: 3px;
  white-space: nowrap;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 28px;
}

.setting-row + .setting-row { border-top: 1px solid rgba(15, 23, 42, 0.045); }

.setting-label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11.5px;
  line-height: 15px;
  font-weight: 500;
  letter-spacing: -0.005em;
  color: #2c3240;
  white-space: nowrap;
}

.detail-toggle {
  position: relative;
  flex: none;
  width: 32px;
  height: 18px;
  border-radius: 999px;
  background: #d9dee8;
  box-shadow: inset 0 1px 1px rgba(15, 23, 42, 0.06);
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
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.22);
}

.detail-toggle.on {
  background: #4d6bfe;
  box-shadow: inset 0 0 0 1px rgba(45, 72, 200, 0.18);
}

.detail-toggle.on::after {
  left: auto;
  right: 2px;
}

.detail-input {
  flex: none;
  width: 50px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 7px;
  background: #fbfcfe;
  box-shadow:
    0 0 0 1px #e2e6ef,
    inset 0 1px 1px rgba(15, 23, 42, 0.03);
  font-family: var(--detail-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 500;
  color: #2b3241;
}

.panel-footer {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid rgba(15, 23, 42, 0.06);
}

.btn-capsule {
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.11);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  color: #1b1d22;
  font-size: 10.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.test-status {
  font-size: 10.5px;
  color: #6e7686;
  white-space: nowrap;
}

.flow-arrow {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #98a1b3;
}

.notification-card {
  flex: none;
  width: 252px;
  min-height: 86px;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 14px;
  border-radius: 17px;
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(15, 23, 42, 0.07);
  box-shadow:
    0 20px 38px -26px rgba(20, 32, 64, 0.30),
    0 3px 10px -5px rgba(15, 23, 42, 0.06);
}

.host-tile {
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #3b4454;
  background: linear-gradient(180deg, #ffffff 0%, #edf1f8 100%);
  border: 1px solid rgba(15, 23, 42, 0.07);
}

.notification-content { min-width: 0; flex: 1; }

.notification-title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: -0.01em;
  color: #1b202c;
  white-space: nowrap;
}

.notification-body {
  margin-top: 3px;
  font-size: 11px;
  line-height: 15px;
  color: #4f5766;
  white-space: nowrap;
}
`

function html(lang, theme) {
  const copy = COPY[lang]
  const notifications = copy.notifications
    .map(([title, body]) => [
      '<article class="notif-card">',
      '  <div class="host-tile" aria-hidden="true">' + HOST_GLYPH + '</div>',
      '  <div class="notif-content">',
      '    <div class="notif-title">' + title + '</div>',
      '    <div class="notif-body">' + body + '</div>',
      '  </div>',
      '</article>',
    ].join(NL))
    .join(NL)
  const rows = copy.rows
    .map(([title, control, value]) => {
      const controlHtml = control === 'value'
        ? '<div class="num-pill">' + value + '</div>'
        : '<div class="toggle' + (value === true ? ' on' : '') + '" aria-hidden="true"></div>'
      return '<div class="setting-row"><div class="setting-title">' + title + '</div>' + controlHtml + '</div>'
    })
    .join(NL)

  return [
    '<!doctype html>',
    '<html lang="' + copy.htmlLang + '">',
    '<head><meta charset="utf-8"><style>' + STYLE + '</style></head>',
    '<body>',
    '<main class="stage" data-theme="' + theme + '" data-lang="' + lang + '">',
    '  <div class="stage-bg"></div>',
    '  <section class="brand-col">',
    '    <div class="brand-top">' + iconAt(36) + '<div class="brand-meta"><span class="brand-name">' + copy.package + '</span><span class="brand-eyebrow">' + copy.eyebrow + '</span></div></div>',
    '    <h1 class="brand-headline">' + copy.headline + '</h1>',
    '    <p class="brand-subhead">' + copy.subhead + '</p>',
    '  </section>',
    '  <section class="notif-stack" aria-label="macOS native notifications">' + notifications + '</section>',
    '  <section class="settings-card" aria-label="Inline plugin settings">',
    '    <div class="settings-header">',
    '      <div class="plugin-icon-slot" aria-hidden="true">' + iconAt(22) + '</div>',
    '      <div><div class="settings-header-title">' + copy.cardTitle + '</div><div class="settings-header-sub">' + copy.package + '</div></div>',
    '    </div>',
    '    <div class="settings-list">' + rows + '</div>',
    '    <div class="settings-footer"><div class="btn-capsule">' + copy.testButton + '</div><div class="test-status">' + copy.testStatus + '</div></div>',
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

  return [
    '<!doctype html>',
    '<html lang="' + copy.htmlLang + '">',
    '<head><meta charset="utf-8"><style>' + DETAIL_STYLE + '</style></head>',
    '<body>',
    '<main class="detail" data-lang="' + lang + '">',
    '  <div class="detail-stage">',
    '    <header class="detail-header">',
    '      <h1 class="detail-title">' + copy.title + '</h1>',
    '      <p class="detail-subtitle">' + copy.subtitle + '</p>',
    '    </header>',
    '    <section class="detail-body">',
    '      <section class="settings-panel" aria-label="' + copy.settingsLabel + '">',
    '        <div class="settings-heading">' + copy.settingsLabel + '</div>',
    '        ' + rows.replaceAll(NL, NL + '        '),
    '        <div class="panel-footer">',
    '          <div class="btn-capsule">' + copy.testButton + '</div>',
    '          <span class="test-status">' + copy.testStatus + '</span>',
    '        </div>',
    '      </section>',
    '      <div class="flow-arrow" aria-hidden="true">' + DETAIL_ARROW + '</div>',
    '      <article class="notification-card" aria-label="macOS notification">',
    '        <div class="host-tile" aria-hidden="true">' + HOST_GLYPH + '</div>',
    '        <div class="notification-content">',
    '          <div class="notification-title">' + copy.notificationTitle + '</div>',
    '          <div class="notification-body">' + copy.notificationBody + '</div>',
    '        </div>',
    '      </article>',
    '    </section>',
    '  </div>',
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
    '  <rect width="640" height="300" rx="16" fill="#f3f4f8"/>',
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
      fs.writeFileSync(htmlPath, html(lang, theme))
      shoot(htmlPath, pngPath, WIDTH, HEIGHT, false)
      execFileSync('cwebp', ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', pngPath, '-o', outPath])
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
    execFileSync('cwebp', [
      '-quiet', '-q', '92', '-m', '6', '-sharp_yuv', pngPath, '-o', webpPath,
    ])
    fs.writeFileSync(outPath, detailSvg(webpPath))
    process.stdout.write(path.relative(ROOT, outPath) + NL)
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true })
}
