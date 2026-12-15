/**
 * Render the four README cover images (zh/en x light/dark) with zero npm dependencies.
 *
 * Visual language:
 *   - deepseek.com/harness: pure architectural surfaces (#fbfbfd / #090b10), cold indigo (#4d6bfe),
 *     restraint, clean negative space, zero decorative noise.
 *   - apple.com.cn/os: Liquid Glass translucent notifications over a soft luminous color field,
 *     crisp 1px specular glass rims, effortless keynote typography.
 *
 * Chrome renders a 1280x680 logical scene at deviceScaleFactor 2 (2560x1360 physical pixels).
 * Cover files live under assets/, deliberately outside package.json's files whitelist.
 * Covers use lossy high-quality WebP (-q 92 -m 6 -sharp_yuv); the light variants are also
 * downsampled to 1280x680 with the same settings for the packaged one-image detail docs.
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
const SCALE = 2
const NL = String.fromCharCode(10)

const RAW_ICON = fs.readFileSync(path.join(ROOT, 'icon.svg'), 'utf8').trim()
const iconAt = (size, suffix) => RAW_ICON
  .replace(/width="36"\s+height="36"/, `width="${size}" height="${size}"`)
  .replaceAll('dsh-cue-pill', `dsh-cue-pill-${suffix}`)
  .replaceAll('dsh-cue-dot', `dsh-cue-dot-${suffix}`)

const HOST_GLYPH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M7.5 8.5L11.5 12L7.5 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 15.5H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.55"/></svg>'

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
      if (theme === 'light') {
        const detail = path.join(ROOT, 'docs', lang === 'zh' ? 'preview.webp' : 'preview.en.webp')
        execFileSync('cwebp', ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', '-resize', String(WIDTH), String(HEIGHT), pngPath, '-o', detail])
      }
    }
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true })
}
