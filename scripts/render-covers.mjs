/**
 * Render the four README cover images (zh/en x light/dark) with zero npm dependencies.
 *
 * Visual references sampled before this rewrite:
 *   - deepseek.com / deepseek.com/harness: #f9f8f8 / #1e232c surfaces, #4d6bfe cold indigo,
 *     1px borders, micro-grid canvas, pill buttons, translucent cards and blur glass.
 *   - apple.com.cn/os: SF Pro / PingFang typography, #0071e3 accent family, generous spacing,
 *     rounded glass surfaces and saturate(180%) backdrop filters.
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

const COPY = {
  zh: {
    appName: '访达',
    menus: ['文件', '编辑', '显示', '前往', '窗口', '帮助'],
    app: '原生通知',
    package: 'dsh-cue',
    firstTitle: '修复构建 · 已完成',
    firstBody: '已修复构建脚本并补上回归测试，产物未改动。',
    secondTitle: '发布脚本 · 等待回答',
    secondBody: '是否确认发布 v0.1.5？',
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
    appName: 'Finder',
    menus: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'],
    app: 'Native notifications',
    package: 'dsh-cue',
    firstTitle: 'Fix the build · Finished',
    firstBody: 'Fixed the build script and added a regression test; package output is unchanged.',
    secondTitle: 'Release script · Answer needed',
    secondBody: 'Confirm publishing v0.1.5?',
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

const ICON = '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M11 14a5 5 0 0 1 10 0v4c0 1.8.7 3.4 2 4.5H9c1.3-1.1 2-2.7 2-4.5v-4Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 25.5a2.5 2.5 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="27" cy="10" r="3" fill="currentColor"/></svg>'
const WIFI = '<svg class="status-icon" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 10.2a11 11 0 0 1 15 0M7.6 13.6a6.6 6.6 0 0 1 8.8 0M10.5 17a2.3 2.3 0 0 1 3 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="19.7" r="1.15" fill="currentColor"/></svg>'
const BATTERY = '<svg class="status-icon" width="22" height="12" viewBox="0 0 24 12" aria-hidden="true"><rect x="1" y="2" width="18" height="8" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="3" y="4" width="12.5" height="4" rx="1" fill="currentColor"/><path d="M21 4.6v2.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'

const STYLE = [
  '* { box-sizing: border-box; }',
  'html, body { margin: 0; width: 1280px; height: 680px; overflow: hidden; }',
  'body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang SC", "Inter", sans-serif; }',
  'body.light {',
  '  --ink-1: #1e232c; --ink-2: #5b6472; --ink-3: #8791a0;',
  '  --ink-notify-title: #141820; --ink-notify-body: #252a34;',
  '  --canvas: radial-gradient(760px 500px at 78% -8%, rgba(176,203,255,0.34) 0%, rgba(176,203,255,0) 66%), radial-gradient(720px 520px at 102% 96%, rgba(194,224,255,0.38) 0%, rgba(194,224,255,0) 68%), radial-gradient(640px 460px at 0% 100%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 66%), linear-gradient(135deg, #f9fafb 0%, #f1f4f9 55%, #e9eef7 100%);',
  '  --grid-line: rgba(30,35,44,0.045);',
  '  --card-bg: linear-gradient(180deg, rgba(255,255,255,0.78), rgba(250,252,255,0.58)); --card-border: rgba(30,35,44,0.10);',
  '  --card-shadow: 0 1px 2px rgba(20,30,50,0.04), 0 12px 30px rgba(20,30,50,0.075), inset 0 1px 0 rgba(255,255,255,0.92);',
  '  --hairline: rgba(30,35,44,0.085); --switch-on: #4d6bfe; --switch-off: rgba(30,35,44,0.16);',
  '  --input-bg: rgba(255,255,255,0.55); --input-border: rgba(30,35,44,0.12); --button-bg: rgba(255,255,255,0.50); --button-border: rgba(30,35,44,0.16);',
  '  --glass-bg: linear-gradient(180deg, rgba(255,255,255,0.76), rgba(242,247,253,0.55)); --glass-border: rgba(255,255,255,0.74);',
  '  --glass-highlight: rgba(255,255,255,0.98); --glass-refract: rgba(15,23,42,0.08); --glass-sheen: linear-gradient(180deg, rgba(255,255,255,0.24), rgba(255,255,255,0) 42%);',
  '  --glass-shadow: 0 1px 1.5px rgba(15,23,42,0.06), 0 10px 24px rgba(15,23,42,0.11), 0 28px 56px rgba(15,23,42,0.12), inset 0 1px 0 var(--glass-highlight), inset 0 -1px 0 var(--glass-refract);',
  '  --icon-bg: linear-gradient(180deg, rgba(255,255,255,0.92), rgba(227,235,245,0.86)); --icon-border: rgba(30,35,44,0.09); --icon-ink: #2a3340;',
  '  --accent: #4d6bfe; --accent-soft: rgba(77,107,254,0.10);',
  '}',
  'body.dark {',
  '  --ink-1: #f2f5fa; --ink-2: #aab4c4; --ink-3: #8e9aaf;',
  '  --ink-notify-title: #f7f9fd; --ink-notify-body: #eef2f8;',
  '  --canvas: radial-gradient(780px 540px at 82% -10%, rgba(77,107,254,0.16) 0%, rgba(77,107,254,0) 66%), radial-gradient(720px 520px at 104% 96%, rgba(80,130,200,0.12) 0%, rgba(80,130,200,0) 68%), radial-gradient(560px 420px at 0% 100%, rgba(4,7,12,0.92) 0%, rgba(4,7,12,0) 68%), linear-gradient(135deg, #111722 0%, #0c111a 52%, #080b11 100%);',
  '  --grid-line: rgba(255,255,255,0.045);',
  '  --card-bg: linear-gradient(180deg, rgba(31,37,50,0.72), rgba(20,25,36,0.64)); --card-border: rgba(255,255,255,0.12);',
  '  --card-shadow: 0 1px 2px rgba(0,0,0,0.35), 0 16px 36px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.08);',
  '  --hairline: rgba(255,255,255,0.09); --switch-on: #6d84ff; --switch-off: rgba(255,255,255,0.16);',
  '  --input-bg: rgba(255,255,255,0.055); --input-border: rgba(255,255,255,0.13); --button-bg: rgba(255,255,255,0.055); --button-border: rgba(255,255,255,0.16);',
  '  --glass-bg: linear-gradient(180deg, rgba(46,55,74,0.68), rgba(20,26,38,0.63)); --glass-border: rgba(255,255,255,0.15);',
  '  --glass-highlight: rgba(255,255,255,0.22); --glass-refract: rgba(0,0,0,0.55); --glass-sheen: linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0) 46%);',
  '  --glass-shadow: 0 1px 2px rgba(0,0,0,0.45), 0 14px 34px rgba(0,0,0,0.36), 0 34px 70px rgba(0,0,0,0.36), inset 0 1px 0 var(--glass-highlight), inset 0 -1px 0 var(--glass-refract);',
  '  --icon-bg: linear-gradient(180deg, rgba(255,255,255,0.13), rgba(255,255,255,0.05)); --icon-border: rgba(255,255,255,0.12); --icon-ink: #e8eef7;',
  '  --accent: #6d84ff; --accent-soft: rgba(109,132,255,0.14);',
  '}',
  '.scene { position: relative; width: 1280px; height: 680px; overflow: hidden; background: var(--canvas); color: var(--ink-1); }',
  '.grid { position: absolute; inset: 0; z-index: 1; pointer-events: none; background-image: linear-gradient(var(--grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--grid-line) 1px, transparent 1px); background-size: 36px 36px; -webkit-mask-image: radial-gradient(ellipse 78% 72% at 50% 46%, #000 18%, transparent 100%); mask-image: radial-gradient(ellipse 78% 72% at 50% 46%, #000 18%, transparent 100%); }',
  '.menubar { position: absolute; left: 0; right: 0; top: 0; height: 32px; z-index: 6; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; font-size: 11px; background: transparent; }',
  '.menus, .status { display: flex; align-items: center; }',
  '.menus { gap: 16px; }',
  '.menus .app-name { color: var(--ink-1); font-weight: 600; letter-spacing: -0.01em; }',
  '.menus span:not(.app-name) { color: var(--ink-2); opacity: 0.86; }',
  '.status { gap: 9px; color: var(--ink-2); }',
  '.status-icon { display: block; opacity: 0.92; }',
  '.clock { margin-left: 2px; font-size: 11.5px; font-weight: 500; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; color: var(--ink-1); }',
  '.config-card { position: absolute; left: 64px; top: 174px; width: 404px; z-index: 3; padding: 15px 17px 14px; border-radius: 22px; background: var(--card-bg); border: 1px solid var(--card-border); box-shadow: var(--card-shadow); -webkit-backdrop-filter: blur(18px) saturate(150%); backdrop-filter: blur(18px) saturate(150%); }',
  '.card-head { display: flex; align-items: center; gap: 10px; padding-bottom: 11px; border-bottom: 1px solid var(--hairline); }',
  '.app-icon { flex: none; display: grid; place-items: center; border: 1px solid var(--icon-border); background: var(--icon-bg); color: var(--icon-ink); box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.55); }',
  'body.dark .app-icon { box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.12); }',
  '.app-icon.small { width: 30px; height: 30px; border-radius: 9px; background: var(--accent-soft); border-color: var(--card-border); color: var(--accent); }',
  '.app-icon.small svg { width: 19px; height: 19px; }',
  '.card-titles { flex: 1; min-width: 0; }',
  '.card-title { font-size: 14px; font-weight: 600; line-height: 1.25; letter-spacing: -0.02em; color: var(--ink-1); }',
  '.card-package { margin-top: 1px; font-size: 10px; color: var(--ink-3); letter-spacing: 0.005em; }',
  '.switch { position: relative; flex: none; width: 33px; height: 19px; border-radius: 999px; background: var(--switch-off); }',
  '.switch.on { background: var(--switch-on); }',
  '.switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 15px; height: 15px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.22); }',
  '.switch.on::after { transform: translateX(14px); }',
  '.rows { display: grid; gap: 10px; padding: 12px 0 11px; }',
  '.row { display: flex; align-items: center; justify-content: space-between; gap: 18px; }',
  '.row-copy { min-width: 0; }',
  '.row-label { font-size: 12px; font-weight: 600; line-height: 1.32; letter-spacing: -0.012em; color: var(--ink-1); }',
  '.row-hint { margin-top: 2px; font-size: 10.2px; line-height: 1.36; color: var(--ink-2); letter-spacing: -0.002em; }',
  '.value-input { flex: none; width: 64px; height: 24px; border-radius: 8px; border: 1px solid var(--input-border); background: var(--input-bg); display: grid; place-items: center; font-size: 11.5px; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--ink-1); }',
  '.test-row { display: flex; align-items: center; gap: 10px; padding-top: 11px; border-top: 1px solid var(--hairline); }',
  '.test-button { height: 26px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--button-border); background: var(--button-bg); display: inline-flex; align-items: center; font-size: 10.5px; font-weight: 500; letter-spacing: -0.005em; color: var(--ink-1); }',
  '.test-status { font-size: 10.5px; color: var(--ink-3); }',
  '.notifications { position: absolute; right: 44px; top: 56px; width: 366px; z-index: 5; display: flex; flex-direction: column; gap: 14px; }',
  '.banner { position: relative; width: 366px; display: flex; align-items: flex-start; gap: 11px; padding: 13px 14px 14px; border-radius: 23px; background: var(--glass-bg); border: 1px solid var(--glass-border); box-shadow: var(--glass-shadow); -webkit-backdrop-filter: blur(28px) saturate(180%); backdrop-filter: blur(28px) saturate(180%); }',
  '.banner::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--glass-sheen); pointer-events: none; }',
  '.banner > * { position: relative; z-index: 1; }',
  '.banner-icon { width: 38px; height: 38px; border-radius: 12px; }',
  '.banner-icon svg { width: 22px; height: 22px; }',
  '.banner-main { flex: 1; min-width: 0; padding-top: 0.5px; }',
  '.banner-title { font-size: 14.5px; font-weight: 600; line-height: 1.28; letter-spacing: -0.02em; color: var(--ink-notify-title); overflow-wrap: anywhere; }',
  '.banner-body { margin-top: 4px; font-size: 12.5px; line-height: 1.42; color: var(--ink-notify-body); letter-spacing: -0.004em; overflow-wrap: anywhere; }',
].join(NL)

function html(lang, theme) {
  const copy = COPY[lang]
  const menus = copy.menus.map((item) => '<span>' + item + '</span>').join('')
  const rows = copy.rows.map(([label, hint, control, value]) => {
    const controlHtml = control === 'value'
      ? '<div class="value-input">' + value + '</div>'
      : '<div class="switch' + (value === true ? ' on' : '') + '"></div>'
    return '<div class="row"><div class="row-copy"><div class="row-label">' + label + '</div><div class="row-hint">' + hint + '</div></div>' + controlHtml + '</div>'
  }).join('')
  const banner = (kind, title, body) => [
    '<div class="banner ' + kind + '">',
    '  <div class="app-icon banner-icon">' + ICON + '</div>',
    '  <div class="banner-main">',
    '    <div class="banner-title">' + title + '</div>',
    '    <div class="banner-body">' + body + '</div>',
    '  </div>',
    '</div>',
  ].join(NL)
  return [
    '<!doctype html>',
    '<html lang="' + lang + '">',
    '<head><meta charset="utf-8"><style>' + STYLE + '</style></head>',
    '<body class="' + theme + '">',
    '<div class="scene">',
    '  <div class="grid"></div>',
    '  <div class="menubar">',
    '    <div class="menus"><span class="app-name">' + copy.appName + '</span>' + menus + '</div>',
    '    <div class="status">' + WIFI + BATTERY + '<span class="clock">14:32</span></div>',
    '  </div>',
    '  <div class="config-card">',
    '    <div class="card-head"><div class="app-icon small">' + ICON + '</div><div class="card-titles"><div class="card-title">' + copy.app + '</div><div class="card-package">' + copy.package + '</div></div><div class="switch on"></div></div>',
    '    <div class="rows">' + rows + '</div>',
    '    <div class="test-row"><div class="test-button">' + copy.testButton + '</div><div class="test-status">' + copy.testStatus + '</div></div>',
    '  </div>',
    '  <div class="notifications">',
    banner('first', copy.firstTitle, copy.firstBody),
    banner('second', copy.secondTitle, copy.secondBody),
    '  </div>',
    '</div>',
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
      const htmlPath = path.join(tempDir, lang + '-' + theme + '.html')
      const pngPath = path.join(tempDir, lang + '-' + theme + '.png')
      const outPath = path.join(assets, 'cover-' + lang + '-' + theme + '.webp')
      fs.writeFileSync(htmlPath, html(lang, theme))
      execFileSync(CHROME, [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
        '--hide-scrollbars', '--no-first-run', '--force-color-profile=srgb',
        '--force-device-scale-factor=' + SCALE,
        '--window-size=' + WIDTH + ',' + HEIGHT,
        '--user-data-dir=' + path.join(tempDir, 'profile'),
        '--screenshot=' + pngPath, 'file://' + htmlPath,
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
