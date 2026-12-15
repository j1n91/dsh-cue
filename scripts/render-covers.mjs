/**
 * Render the four README cover images (zh/en x light/dark) and the two DSH plugin detail
 * cards (zh/en) with zero npm dependencies.
 *
 * Visual language:
 *   - README covers: deepseek.com/harness's pure architectural surfaces (#fbfbfd / #090b10),
 *     cold indigo (#4d6bfe), and Liquid Glass notifications over a soft luminous field.
 *   - DSH detail cards: the official 640x300 (32:15) light-gray rounded card (#f3f4f8), a
 *     restrained serif title, and one compact illustration flowing from the row's four inline
 *     options through an arrow to the native notification card. DSH shows the plugin icon,
 *     package title, and description above this image, so the card does not repeat them.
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
const iconAt = (size, suffix) => RAW_ICON
  .replace(/width="36"\s+height="36"/, `width="${size}" height="${size}"`)
  .replaceAll('dsh-cue-pill', `dsh-cue-pill-${suffix}`)
  .replaceAll('dsh-cue-dot', `dsh-cue-dot-${suffix}`)

const HOST_GLYPH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M7.5 8.5L11.5 12L7.5 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 15.5H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.55"/></svg>'

const DETAIL_ARROW = '<svg width="26" height="16" viewBox="0 0 26 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1.5 8H24.5M18.5 2L24.5 8L18.5 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const COPY = {
  zh: {
    htmlLang: 'zh-CN',
    eyebrow: 'DeepSeek Harness · macOS',
    headline: '原生系统通知，不加界面。',
    subhead: '会话结束或等你处理时，发一条 macOS 通知。',
    traits: [
      ['通知是状态，不是消息流', '每个会话只留一条，新结果直接替换旧通知'],
      ['默认不打扰', '窗口聚焦时静默，授权与提问有 1.2 秒宽限'],
      ['四项配置就在行内', '不做角标、提示音或历史面板，打开插件行直接改'],
    ],
    notifications: [
      ['重构导出模块 · 已完成', '已拆分流式写入逻辑，全部单元测试通过，未改动公开接口。'],
      ['依赖升级 · 等待回答', '是否连同主版本一并升级？'],
    ],
    cardTitle: '原生通知',
    package: 'dsh-cue',
    rows: [
      ['窗口聚焦时保持安静', '窗口在前台时跳过通知', 'switch', true],
      ['授权与提问的延迟（毫秒）', '宽限期内已处理则不再出现', 'value', '1200'],
      ['也通知子代理会话', '后台子代理默认静默', 'switch', false],
      ['附带回复摘要', '正文附带最后一段纯文本摘要', 'switch', true],
    ],
    testButton: '发送测试通知',
    testStatus: '已发送测试通知',
  },
  en: {
    htmlLang: 'en',
    eyebrow: 'DeepSeek Harness · macOS',
    headline: 'Native macOS alerts.<br>No extra UI.',
    subhead: 'One system notification when a turn finishes or waits for you.',
    traits: [
      ['State, not a feed', 'One active alert per session — new results replace the old one'],
      ['Quiet by default', 'Silent while focused; 1.2 s grace for approvals and questions'],
      ['Inline settings only', 'No badges, sounds, or history panel — just four row controls'],
    ],
    notifications: [
      ['Refactor export module · Finished', 'Split the streaming writer into a helper; all unit tests pass with no API changes.'],
      ['Upgrade dependencies · Answer needed', 'Include major version bumps?'],
    ],
    cardTitle: 'Native notifications',
    package: 'dsh-cue',
    rows: [
      ['Stay quiet while focused', 'Skip notifications while the window is in front', 'switch', true],
      ['Approval and question delay (ms)', 'Requests handled inside the window stay silent', 'value', '1200'],
      ['Notify for subagent sessions', 'Background subagents stay silent', 'switch', false],
      ['Include a reply excerpt', 'Attach a plain-text excerpt of the last reply', 'switch', true],
    ],
    testButton: 'Send test notification',
    testStatus: 'Test notification sent',
  },
}

/** Copy for the compact DSH plugin-detail cards; the page already supplies title and icon. */
const DETAIL_COPY = {
  zh: {
    htmlLang: 'zh-CN',
    title: '原生系统通知，不加界面',
    subtitle: '回合结束或等你回应时，发一条 macOS 通知。',
    notificationTitle: '重构导出模块 · 已完成',
    notificationBody: '全部测试通过，未改动公开接口。',
    settingsLabel: '行内四项配置',
    rows: [
      ['窗口聚焦时保持安静', 'switch', true],
      ['授权与提问的延迟（毫秒）', 'value', '1200'],
      ['也通知子代理会话', 'switch', false],
      ['附带回复摘要', 'switch', true],
    ],
  },
  en: {
    htmlLang: 'en',
    title: 'Native notifications, no extra UI.',
    subtitle: 'One macOS notification when a turn finishes or needs your input.',
    notificationTitle: 'Refactor module · Finished',
    notificationBody: 'All tests pass; no API changes.',
    settingsLabel: 'Four inline options',
    rows: [
      ['Stay quiet while focused', 'switch', true],
      ['Approval and question delay (ms)', 'value', '1200'],
      ['Notify for subagent sessions', 'switch', false],
      ['Include a reply excerpt', 'switch', true],
    ],
  },
}

const STYLE = `
:root {
  --font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Hiragino Sans GB", "PingFang SC", sans-serif;
  --font-text: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans GB", "PingFang SC", sans-serif;
  --font-ui: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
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

/* =====================================================================
   LIGHT THEME — APPLE SILK ALABASTER + LIQUID GLASS
   ===================================================================== */
.stage[data-theme="light"] {
  --bg-base: #fbfbfd;
  --bg-field:
    radial-gradient(640px 460px at 88% 14%, rgba(168, 198, 255, 0.52), transparent 68%),
    radial-gradient(560px 420px at 66% 32%, rgba(214, 224, 255, 0.45), transparent 68%),
    radial-gradient(680px 500px at 92% 86%, rgba(196, 228, 255, 0.42), transparent 70%),
    linear-gradient(180deg, #fcfcfd 0%, #f5f6fa 100%);

  --accent: #4d6bfe;
  --accent-soft: rgba(77, 107, 254, 0.08);
  --accent-border: rgba(77, 107, 254, 0.14);

  --text-primary: #1d1d1f;
  --text-secondary: #515866;
  --text-muted: #868e9c;

  --card-bg: rgba(255, 255, 255, 0.86);
  --card-border: rgba(255, 255, 255, 0.96);
  --card-outer-ring: rgba(15, 23, 42, 0.068);
  --card-inner-rim: rgba(255, 255, 255, 0.98);
  --card-divider: rgba(15, 23, 42, 0.06);
  --card-shadow:
    0 24px 56px -20px rgba(15, 23, 42, 0.11),
    0 4px 14px -4px rgba(15, 23, 42, 0.045);

  --toggle-off: #d7dde8;
  --toggle-on: #4d6bfe;

  --input-bg: rgba(255, 255, 255, 0.95);
  --input-border: rgba(15, 23, 42, 0.10);
  --btn-bg: rgba(255, 255, 255, 0.96);
  --btn-border: rgba(15, 23, 42, 0.11);
  --btn-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  --btn-text: #1d1d1f;

  /* True Liquid Glass: luminous frosted translucency + crisp specular rim */
  --notif-bg: rgba(255, 255, 255, 0.64);
  --notif-border: rgba(255, 255, 255, 0.92);
  --notif-outer-ring: rgba(15, 23, 42, 0.065);
  --notif-inner-top: rgba(255, 255, 255, 0.98);
  --notif-inner-bottom: rgba(77, 107, 254, 0.08);
  --notif-shadow:
    0 18px 40px -14px rgba(24, 42, 84, 0.14),
    0 4px 12px -3px rgba(15, 23, 42, 0.05);
  --notif-title: #16181d;
  --notif-body: #3c4454;

  --host-tile-bg: linear-gradient(180deg, #ffffff 0%, #eef2f9 100%);
  --host-tile-border: rgba(15, 23, 42, 0.08);
  --host-tile-fg: #3b4454;
}

/* =====================================================================
   DARK THEME — DEEP OBSIDIAN + SAPPHIRE LIQUID GLASS
   ===================================================================== */
.stage[data-theme="dark"] {
  --bg-base: #080a0f;
  --bg-field:
    radial-gradient(660px 460px at 88% 14%, rgba(77, 107, 254, 0.28), transparent 64%),
    radial-gradient(540px 400px at 66% 30%, rgba(52, 92, 214, 0.16), transparent 66%),
    radial-gradient(640px 460px at 94% 88%, rgba(45, 118, 224, 0.14), transparent 68%),
    linear-gradient(180deg, #0b0e15 0%, #07090e 100%);

  --accent: #6c84ff;
  --accent-soft: rgba(108, 132, 255, 0.12);
  --accent-border: rgba(108, 132, 255, 0.22);

  --text-primary: #f5f7fb;
  --text-secondary: #a1acbf;
  --text-muted: #6c778b;

  --card-bg: rgba(24, 28, 38, 0.80);
  --card-border: rgba(255, 255, 255, 0.11);
  --card-outer-ring: rgba(0, 0, 0, 0.48);
  --card-inner-rim: rgba(255, 255, 255, 0.09);
  --card-divider: rgba(255, 255, 255, 0.07);
  --card-shadow:
    0 28px 64px -18px rgba(0, 0, 0, 0.68),
    0 6px 18px -6px rgba(0, 0, 0, 0.36);

  --toggle-off: #353e4e;
  --toggle-on: #667fff;

  --input-bg: rgba(11, 14, 21, 0.72);
  --input-border: rgba(255, 255, 255, 0.11);
  --btn-bg: rgba(255, 255, 255, 0.06);
  --btn-border: rgba(255, 255, 255, 0.13);
  --btn-shadow: 0 1px 2px rgba(0, 0, 0, 0.24);
  --btn-text: #eef1f8;

  /* True Liquid Glass (Dark): deep frosted refraction, zero plastic white band */
  --notif-bg: rgba(34, 42, 60, 0.56);
  --notif-border: rgba(255, 255, 255, 0.20);
  --notif-outer-ring: rgba(0, 0, 0, 0.46);
  --notif-inner-top: rgba(255, 255, 255, 0.24);
  --notif-inner-bottom: rgba(120, 152, 255, 0.12);
  --notif-shadow:
    0 20px 44px -14px rgba(0, 0, 0, 0.62),
    0 4px 12px -3px rgba(0, 0, 0, 0.34);
  --notif-title: #f6f8fc;
  --notif-body: #ccd6e6;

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

/* =====================================================================
   LEFT COLUMN — APPLE × DEEPSEEK EDITORIAL HERO
   ===================================================================== */
.brand-col {
  position: absolute;
  left: 72px;
  top: 50%;
  transform: translateY(-50%);
  width: 468px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  z-index: 2;
}

.brand-top {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 28px;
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
  line-height: 1.15;
  color: var(--text-primary);
}

.brand-eyebrow {
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: -0.005em;
  color: var(--text-muted);
}

.brand-headline {
  font-family: var(--font-display);
  font-size: 36px;
  font-weight: 600;
  letter-spacing: -0.032em;
  line-height: 1.18;
  color: var(--text-primary);
  margin-bottom: 12px;
}

.stage[data-lang="en"] .brand-headline {
  font-size: 38px;
  line-height: 1.12;
  letter-spacing: -0.036em;
}

.brand-subhead {
  font-size: 16.5px;
  font-weight: 400;
  line-height: 1.55;
  letter-spacing: -0.01em;
  color: var(--text-secondary);
  margin-bottom: 34px;
}

.brand-traits {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.brand-traits li {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.trait-title {
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: -0.012em;
  color: var(--text-primary);
}

.trait-desc {
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--text-secondary);
}

/* =====================================================================
   RIGHT COLUMN — BALANCED DSH SETTINGS + LIQUID GLASS NOTIFICATIONS
   ===================================================================== */
.settings-card,
.notif-stack {
  font-family: var(--font-ui);
}

.settings-card {
  position: absolute;
  left: 604px;
  top: 230px;
  width: 532px;
  padding: 22px 24px 18px;
  border-radius: 24px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow:
    0 0 0 1px var(--card-outer-ring),
    var(--card-shadow),
    inset 0 1px 0 var(--card-inner-rim);
  -webkit-backdrop-filter: blur(28px) saturate(170%);
  backdrop-filter: blur(28px) saturate(170%);
  z-index: 2;
}

.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 15px;
  border-bottom: 1px solid var(--card-divider);
}

.settings-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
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
  font-size: 15px;
  font-weight: 600;
  line-height: 1.28;
  color: var(--text-primary);
}

.settings-header-sub {
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.3;
  color: var(--text-muted);
  margin-top: 2px;
}

.settings-list {
  display: flex;
  flex-direction: column;
  padding: 4px 0;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 11px 0;
}

.setting-copy { min-width: 0; }

.setting-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.32;
  color: var(--text-primary);
}

.setting-desc {
  font-size: 12px;
  line-height: 1.38;
  color: var(--text-muted);
  margin-top: 3px;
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

.toggle.on {
  background: var(--toggle-on);
}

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
  margin-top: 4px;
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
}

.test-status {
  font-size: 12px;
  color: var(--text-muted);
}

.notif-stack {
  position: absolute;
  right: 52px;
  top: 44px;
  width: 416px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  z-index: 4;
}

.notif-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 18px;
  min-height: 76px;
  border-radius: 23px;
  background: var(--notif-bg);
  border: 1px solid var(--notif-border);
  box-shadow:
    0 0 0 1px var(--notif-outer-ring),
    var(--notif-shadow),
    inset 0 1px 0 var(--notif-inner-top),
    inset 0 -1px 0 var(--notif-inner-bottom);
  -webkit-backdrop-filter: blur(36px) saturate(200%);
  backdrop-filter: blur(36px) saturate(200%);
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
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--notif-title);
  letter-spacing: -0.014em;
}

.notif-body {
  font-size: 13px;
  line-height: 1.44;
  color: var(--notif-body);
  margin-top: 3px;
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

/* The official detail previews are full-bleed light cards; DSH adds the 12px markdown
   image radius on top of this 16px card radius. */
.detail-stage {
  position: relative;
  width: 640px;
  height: 300px;
  overflow: hidden;
  border-radius: 16px;
  background:
    radial-gradient(420px 260px at 86% 0%, rgba(207, 220, 255, 0.55), transparent 72%),
    #f3f4f8;
  box-shadow: inset 0 0 0 1px rgba(22, 30, 48, 0.04);
  user-select: none;
}

.detail-header {
  position: absolute;
  left: 32px;
  top: 32px;
  right: 32px;
}

.detail-title {
  font-family: "Songti SC", "STSong", "Iowan Old Style", "Palatino", Georgia, serif;
  font-size: 24px;
  font-weight: 600;
  line-height: 30px;
  letter-spacing: 0.005em;
  color: #1c2130;
}

.detail[data-lang="en"] .detail-title {
  font-family: "Iowan Old Style", "Palatino", Georgia, "Songti SC", serif;
  font-size: 25px;
  font-weight: 500;
  letter-spacing: -0.012em;
}

.detail-subtitle {
  margin-top: 4px;
  font-size: 12px;
  line-height: 17px;
  letter-spacing: -0.005em;
  color: #6d7585;
}

.detail-body {
  position: absolute;
  left: 32px;
  right: 32px;
  top: 94px;
  bottom: 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.settings-panel {
  flex: none;
  width: 278px;
  padding: 11px 13px 10px;
  border-radius: 15px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-shadow:
    0 0 0 1px rgba(22, 30, 48, 0.07),
    0 20px 38px -26px rgba(22, 30, 48, 0.30),
    0 2px 6px -2px rgba(22, 30, 48, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.settings-heading {
  font-size: 10.5px;
  font-weight: 600;
  line-height: 13px;
  letter-spacing: 0.015em;
  color: #8b92a0;
  margin-bottom: 2px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 31px;
}

.setting-label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11.5px;
  line-height: 15px;
  font-weight: 500;
  letter-spacing: -0.005em;
  color: #2f3542;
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
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 500;
  color: #2b3241;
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
  width: 246px;
  min-height: 88px;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 14px;
  border-radius: 17px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.99) 0%, rgba(248, 250, 253, 0.96) 100%);
  box-shadow:
    0 0 0 1px rgba(22, 30, 48, 0.06),
    0 20px 38px -24px rgba(25, 39, 75, 0.28),
    0 4px 12px -6px rgba(22, 30, 48, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.95);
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
  box-shadow:
    0 0 0 1px rgba(22, 30, 48, 0.07),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.notification-content {
  min-width: 0;
  padding-top: 1px;
}

.notification-title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: -0.01em;
  color: #1b202c;
}

.notification-body {
  margin-top: 3px;
  font-size: 11px;
  line-height: 15px;
  color: #5d6575;
}
`

function html(lang, theme) {
  const copy = COPY[lang]
  const traits = copy.traits
    .map(([title, desc]) => `<li><span class="trait-title">${title}</span><span class="trait-desc">${desc}</span></li>`)
    .join('')
  const notifications = copy.notifications
    .map(([title, body]) => [
      '<article class="notif-card">',
      `  <div class="host-tile" aria-hidden="true">${HOST_GLYPH}</div>`,
      '  <div class="notif-content">',
      `    <div class="notif-title">${title}</div>`,
      `    <div class="notif-body">${body}</div>`,
      '  </div>',
      '</article>',
    ].join(NL))
    .join(NL)
  const rows = copy.rows
    .map(([title, desc, control, value]) => {
      const controlHtml = control === 'value'
        ? `<div class="num-pill">${value}</div>`
        : `<div class="toggle${value === true ? ' on' : ''}" aria-hidden="true"></div>`
      return `<div class="setting-row"><div class="setting-copy"><div class="setting-title">${title}</div><div class="setting-desc">${desc}</div></div>${controlHtml}</div>`
    })
    .join(NL)

  return [
    '<!doctype html>',
    `<html lang="${copy.htmlLang}">`,
    `<head><meta charset="utf-8"><style>${STYLE}</style></head>`,
    '<body>',
    `<main class="stage" data-theme="${theme}" data-lang="${lang}">`,
    '  <div class="stage-bg"></div>',
    '  <section class="brand-col">',
    `    <div class="brand-top">${iconAt(42, 'hero')}<div class="brand-meta"><span class="brand-name">${copy.package}</span><span class="brand-eyebrow">${copy.eyebrow}</span></div></div>`,
    `    <h1 class="brand-headline">${copy.headline}</h1>`,
    `    <p class="brand-subhead">${copy.subhead}</p>`,
    `    <ul class="brand-traits">${traits}</ul>`,
    '  </section>',
    `  <section class="notif-stack" aria-label="macOS native notifications">${notifications}</section>`,
    '  <section class="settings-card" aria-label="Inline plugin settings">',
    '    <div class="settings-header">',
    `      <div class="settings-header-left"><div class="plugin-icon-slot" aria-hidden="true">${iconAt(22, 'card')}</div><div><div class="settings-header-title">${copy.cardTitle}</div><div class="settings-header-sub">${copy.package}</div></div></div>`,
    '      <div class="toggle on" aria-hidden="true"></div>',
    '    </div>',
    `    <div class="settings-list">${rows}</div>`,
    `    <div class="settings-footer"><div class="btn-capsule">${copy.testButton}</div><div class="test-status">${copy.testStatus}</div></div>`,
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
        ? `<div class="detail-input">${value}</div>`
        : `<div class="detail-toggle${value === true ? ' on' : ''}" aria-hidden="true"></div>`
      return `<div class="setting-row"><span class="setting-label">${label}</span>${controlHtml}</div>`
    })
    .join(NL)

  return [
    '<!doctype html>',
    `<html lang="${copy.htmlLang}">`,
    `<head><meta charset="utf-8"><style>${DETAIL_STYLE}</style></head>`,
    '<body>',
    `<main class="detail" data-lang="${lang}">`,
    '  <div class="detail-stage">',
    '    <header class="detail-header">',
    `      <h1 class="detail-title">${copy.title}</h1>`,
    `      <p class="detail-subtitle">${copy.subtitle}</p>`,
    '    </header>',
    '    <section class="detail-body">',
    `      <section class="settings-panel" aria-label="${copy.settingsLabel}">`,
    `        <div class="settings-heading">${copy.settingsLabel}</div>`,
    `        ${rows.replaceAll(NL, NL + '        ')}`,
    '      </section>',
    `      <div class="flow-arrow" aria-hidden="true">${DETAIL_ARROW}</div>`,
    '      <article class="notification-card" aria-label="macOS notification">',
    `        <div class="host-tile" aria-hidden="true">${HOST_GLYPH}</div>`,
    '        <div class="notification-content">',
    `          <div class="notification-title">${copy.notificationTitle}</div>`,
    `          <div class="notification-body">${copy.notificationBody}</div>`,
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
    `  <image width="640" height="300" href="data:image/webp;base64,${base64}"/>`,
    '</svg>',
    '',
  ].join(NL)
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-cue-cover-'))
const assets = path.join(ROOT, 'assets')
fs.mkdirSync(assets, { recursive: true })
try {
  for (const lang of ['zh', 'en']) {
    for (const theme of ['light', 'dark']) {
      const htmlPath = path.join(tempDir, `${lang}-${theme}.html`)
      const pngPath = path.join(tempDir, `${lang}-${theme}.png`)
      const outPath = path.join(assets, `cover-${lang}-${theme}.webp`)
      fs.writeFileSync(htmlPath, html(lang, theme))
      execFileSync(CHROME, [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
        '--hide-scrollbars', '--no-first-run', '--force-color-profile=srgb',
        `--force-device-scale-factor=${SCALE}`,
        `--window-size=${WIDTH},${HEIGHT}`,
        `--user-data-dir=${path.join(tempDir, 'profile')}`,
        `--screenshot=${pngPath}`, `file://${htmlPath}`,
      ], { stdio: 'ignore' })
      execFileSync('cwebp', ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', pngPath, '-o', outPath])
      process.stdout.write(path.relative(ROOT, outPath) + NL)
    }
  }

  for (const lang of ['zh', 'en']) {
    const htmlPath = path.join(tempDir, `detail-${lang}.html`)
    const pngPath = path.join(tempDir, `detail-${lang}.png`)
    const webpPath = path.join(tempDir, `detail-${lang}.webp`)
    const outPath = path.join(ROOT, 'docs', lang === 'zh' ? 'preview.zh.svg' : 'preview.svg')
    fs.writeFileSync(htmlPath, detailHtml(lang))
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
      '--hide-scrollbars', '--no-first-run', '--force-color-profile=srgb',
      '--default-background-color=00000000',
      `--force-device-scale-factor=${SCALE}`,
      `--window-size=${DETAIL_WIDTH},${DETAIL_HEIGHT}`,
      `--user-data-dir=${path.join(tempDir, 'profile')}`,
      `--screenshot=${pngPath}`, `file://${htmlPath}`,
    ], { stdio: 'ignore' })
    execFileSync('cwebp', [
      '-quiet', '-q', '92', '-m', '6', '-sharp_yuv', pngPath, '-o', webpPath,
    ])
    fs.writeFileSync(outPath, detailSvg(webpPath))
    process.stdout.write(path.relative(ROOT, outPath) + NL)
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true })
}
