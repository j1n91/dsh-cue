import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const read = (name) => fs.readFileSync(new URL(name, root), 'utf8')
const exists = (name) => fs.existsSync(new URL(name, root))
const manifest = JSON.parse(read('package.json'))

/** A released version: `major.minor.patch` with optional pre-release and build metadata. */
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

test('manifest is publishable', () => {
  assert.equal(manifest.name, 'dsh-cue')
  assert.match(manifest.version, SEMVER, 'the version is a legal semver string')
  assert.equal(manifest.private, undefined, 'a private package cannot be published')
  assert.equal(manifest.publishConfig?.access, 'public')
  assert.equal(manifest.license, 'SEE LICENSE IN LICENSE')
  assert.equal(manifest.author, 'j1n91')
  assert.match(manifest.repository.url, /github\.com\/j1n91\/dsh-cue/)
  assert.match(manifest.bugs.url, /github\.com\/j1n91\/dsh-cue/)
  assert.match(manifest.homepage, /github\.com\/j1n91\/dsh-cue/)
  assert.equal(manifest.icon, undefined, 'the icon is declared once through the ./icon export')
  assert.equal(manifest.exports['./icon'], './icon.svg')
  assert.equal(manifest.engines.dsh, '>=0.4.0-alpha.1')
  assert.equal(Array.isArray(manifest.keywords) && manifest.keywords.length > 0, true)
  assert.equal(manifest.keywords.length <= 10, true, 'keywords stay a short list, not a wall')
})

test('the license is the MITNC-1.1 text and both READMEs advertise it', () => {
  const license = read('LICENSE')
  assert.match(license, /^MIT \+ No Capture License \(MITNC-1\.1\)\n/)
  assert.match(license, /^SPDX-License-Identifier: LicenseRef-MITNC-1\.1$/m)
  assert.match(license, /^Source-Available License \(Not OSI Open Source\)$/m)
  assert.match(license, /^Copyright \(c\) 2026 j1n91$/m)
  assert.match(license, /^1\. NOTICE, CMI, AND FLOW-DOWN\./m)
  assert.match(license, /^2\. NO CAPTURE EXCLUSION AND RESERVATION OF RIGHTS\./m)
  assert.match(license, /^3\. DISCLAIMER\./m)
  assert.equal(license.includes('The Shop'), false, 'the upstream placeholder is replaced')
  for (const doc of ['README.md', 'README.en.md']) {
    const text = read(doc)
    assert.match(
      text,
      /\[!\[License: MITNC-1\.1\]\(https:\/\/img\.shields\.io\/badge\/license-MITNC--1\.1-7b8794\?style=flat-square\)\]\(https:\/\/github\.com\/j1n91\/dsh-cue\/blob\/main\/LICENSE\)/,
      `${doc} carries the MITNC-1.1 badge`,
    )
    assert.equal(text.includes('badge/license-MIT-'), false, `${doc} no longer advertises MIT`)
    assert.equal(text.includes('badge/license-MITNC--1.0-'), false, `${doc} no longer advertises MITNC-1.0`)
  }
})

test('the changelog documents the version the manifest ships', () => {
  const heading = `## [${manifest.version}]`
  const link = `[${manifest.version}]:`
  const lines = read('CHANGELOG.md').split('\n')
  assert.equal(
    lines.some((line) => line.startsWith(heading)),
    true,
    `CHANGELOG.md contains ${heading}`,
  )
  const definition = lines.find((line) => line.startsWith(link))
  assert.notEqual(definition, undefined, `CHANGELOG.md defines the ${link} compare link`)
  assert.match(
    definition,
    /^\[[^\]]+\]:\s+https:\/\/github\.com\/j1n91\/dsh-cue\/(?:compare|releases)\//u,
    'the link definition points at the repository',
  )
})

test('every export points at a plain packaged path', () => {
  assert.equal(manifest.exports['./cordis.patch.yml'], './cordis.patch.yml')
  for (const [key, target] of Object.entries(manifest.exports)) {
    if (key === './package.json' || target.includes('*')) continue
    assert.equal(exists(target), true, `export ${key} -> ${target}`)
  }
})

test('the files whitelist covers runtime, store docs, and nothing else', () => {
  const listed = manifest.files
  // Only what the plugin and the store detail page need; contributor notes stay out.
  const storeDocs = ['docs/DETAIL.md', 'docs/DETAIL.zh.md', 'docs/preview.svg', 'docs/preview.zh.svg']
  const required = [
    'index.js', 'client.js', 'lib', 'cordis.patch.yml', 'locale/*.json',
    ...storeDocs,
    'icon.svg', 'README.md', 'README.en.md', 'CHANGELOG.md', 'LICENSE',
  ]
  for (const entry of required) {
    assert.equal(listed.includes(entry), true, `files includes ${entry}`)
  }
  for (const forbidden of ['test', 'test/', '.gitignore', 'docs', 'docs/architecture.md', 'docs/architecture.en.md', 'assets']) {
    assert.equal(listed.includes(forbidden), false, `files excludes ${forbidden}`)
  }
  for (const entry of listed) {
    if (entry.includes('*')) continue
    assert.equal(exists(entry), true, `packaged entry exists: ${entry}`)
  }
})

test('locale metadata names the capability, not the package', () => {
  const limits = { zh: [35, 60], en: [80, 140] }
  for (const language of ['en', 'zh']) {
    const meta = JSON.parse(read(`locale/${language}.json`)).meta
    assert.equal(typeof meta.title, 'string')
    assert.notEqual(meta.title, manifest.name, `${language} title is human readable`)
    assert.equal(typeof meta.description, 'string')
    const [min, max] = limits[language]
    assert.equal(meta.description.length >= min, true, `${language} description states the capability`)
    assert.equal(meta.description.length <= max, true, `${language} description stays one sentence`)
    assert.match(meta.description, language === 'zh' ? /界面/ : /\bUI\b|interface/i, `${language} description states the boundary`)
    assert.match(meta.description, /macOS/i)
    if (language === 'en') {
      assert.match(meta.description, /[.!?]$/u, 'English description ends with sentence punctuation')
      const proper = new Set(['macOS', 'DeepSeek', 'Harness', 'DSH', 'UI', 'Git', 'GitHub'])
      for (const field of ['title', 'description']) {
        const words = meta[field].replace(/[(),;:.]/g, '').split(/\s+/).filter(Boolean)
        for (const word of words.slice(1)) {
          if (/^[A-Z]/u.test(word)) {
            assert.equal(
              proper.has(word) || word === word.toUpperCase(),
              true,
              `English ${field} stays sentence case: ${word}`,
            )
          }
        }
      }
    }
  }
})

test('each locale points at its own one-image detail document', () => {
  const expected = {
    en: { detail: 'docs/DETAIL.md', image: 'preview.svg' },
    zh: { detail: 'docs/DETAIL.zh.md', image: 'preview.zh.svg' },
  }
  for (const [language, { detail, image: expectedImage }] of Object.entries(expected)) {
    const meta = JSON.parse(read(`locale/${language}.json`)).meta
    assert.equal(meta.detail, detail, `${language} detail follows the interface language`)
    assert.equal(detail.includes('\\'), false, 'the detail path uses forward slashes')
    assert.equal(detail.startsWith('/'), false, 'the detail path is relative to the package root')
    assert.equal(
      detail.split('/').some((segment) => segment === '' || segment === '.' || segment === '..'),
      false,
      'the detail path stays inside the package',
    )
    assert.match(detail, /\.(?:md|markdown)$/i)
    assert.equal(exists(detail), true, `${detail} ships with the locale that names it`)
    const lines = read(detail).split('\n').filter((line) => line.trim() !== '')
    assert.equal(lines.length, 1, `${detail} contains only its image`)
    const image = /^!\[[^\]]+\]\(([^)]+)\)$/.exec(lines[0])
    assert.notEqual(image, null, `${detail} is one Markdown image`)
    assert.equal(image[1], expectedImage, `${detail} references its language preview`)
    assert.equal(image[1].includes('://'), false, `${detail} uses a packaged image`)
    assert.equal(
      fs.existsSync(new URL(image[1], new URL(detail, root))),
      true,
      `${detail} -> ${image[1]}`,
    )
  }
})

test('the detail previews are a self-contained 640×300 English/Chinese SVG pair', () => {
  const files = fs.readdirSync(new URL('docs/', root)).filter((name) => !name.startsWith('.')).sort()
  assert.deepEqual(
    files,
    ['DETAIL.md', 'DETAIL.zh.md', 'architecture.en.md', 'architecture.md', 'preview.svg', 'preview.zh.svg'],
    'the docs directory holds the bilingual detail documents, architecture docs, and preview SVGs',
  )
  const pair = ['docs/preview.svg', 'docs/preview.zh.svg']
  const sources = []
  let bytes = 0
  for (const path of pair) {
    const svg = read(path)
    sources.push(svg)
    bytes += Buffer.byteLength(svg)
    assert.doesNotMatch(svg, /<script\b|<style\b|<foreignObject\b|<text\b|<animate\b|<animateTransform\b|<animateMotion\b|<set\b/i, `${path} has no executable, styling, text, or animation elements`)
    assert.doesNotMatch(svg, /\son[a-z]+\s*=/i, `${path} has no event handlers`)
    const rootTag = /^<svg\b([^>]*)>/u.exec(svg)
    assert.notEqual(rootTag, null, `${path} starts with an svg root`)
    assert.match(rootTag[1], /\bxmlns="http:\/\/www\.w3\.org\/2000\/svg"/u, `${path} uses the SVG namespace`)
    assert.match(rootTag[1], /\bwidth="640"/u, `${path} has a fixed 640 width`)
    assert.match(rootTag[1], /\bheight="300"/u, `${path} has a fixed 300 height`)
    assert.match(rootTag[1], /\bviewBox="0 0 640 300"/u, `${path} uses the fixed 32:15 canvas`)
    assert.match(svg, /<(?:path|rect|circle|ellipse|line|polyline|polygon)\b/u, `${path} carries vector geometry`)
    const image = /<image\b(?=[^>]*\bwidth="640")(?=[^>]*\bheight="300")(?=[^>]*\bhref="data:image\/webp;base64,([A-Za-z0-9+/]+=*)")[^>]*\/>/u.exec(svg)
    assert.notEqual(image, null, `${path} embeds a 640x300 base64 WebP with an image element`)
    const webp = Buffer.from(image[1], 'base64')
    assert.equal(webp.subarray(0, 4).toString('latin1'), 'RIFF', `${path} embeds a RIFF container`)
    assert.equal(webp.subarray(8, 12).toString('latin1'), 'WEBP', `${path} embeds a WebP image`)
    const withoutEmbeddedImage = svg.replace(/href="data:image\/webp;base64,[A-Za-z0-9+/]+=*"/gu, 'href="#embedded"')
    assert.doesNotMatch(withoutEmbeddedImage, /\b(?:href|xlink:href|src)\s*=\s*"(?!#)/iu, `${path} has no external href or src`)
    for (const match of withoutEmbeddedImage.matchAll(/url\(\s*['"]?([^)'\s]+)/giu)) {
      assert.match(match[1], /^#/u, `${path} only references local ids in url()`)
    }
    const withoutNamespaces = withoutEmbeddedImage.replace(/\bxmlns(?::[a-z]+)?="[^"]*"/giu, '')
    assert.doesNotMatch(withoutNamespaces, /https?:\/\//iu, `${path} has no remote references`)
  }
  assert.notEqual(sources[0], sources[1], 'English and Chinese previews carry translated content')
  assert.equal(bytes < 1024 * 1024, true, `the preview pair stays under 1 MiB (got ${bytes} bytes)`)
})

test('the bundle manifest stays minimal and host-owned', () => {
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.bundle.platforms, undefined, 'macOS is documented, not gated')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.equal(manifest.dsh.client.inject, undefined, 'a listed package the Host cannot deliver parks the entry')
  assert.equal(manifest.dsh.compatibility, undefined, 'the compatibility map is no longer read')
})

test('the patch inserts one component row whose id is the package name', () => {
  const patch = read('cordis.patch.yml')
  assert.equal((patch.match(/- insert:/g) ?? []).length, 1)
  assert.match(patch, /id: dsh-cue\b/)
  assert.match(patch, /name: dsh-cue/)
})

test('the icon is a self-contained 36×36 SVG', () => {
  const svg = read('icon.svg')
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.match(svg, /width="36"/)
  assert.match(svg, /height="36"/)
  assert.match(svg, /viewBox="0 0 36 36"/)
  assert.doesNotMatch(svg, /<text|<image|<style|on[a-z]+=/)
})

test('the README cover images use GitHub Raw URLs and stay out of the npm package', () => {
  const raw = 'https://raw.githubusercontent.com/j1n91/dsh-cue/main/'
  const packaged = (file) => manifest.files.some((entry) => (
    entry === file || file.startsWith(`${entry.replace(/\/$/, '')}/`)
  ))
  for (const doc of ['README.md', 'README.en.md']) {
    const picture = /<picture>([\s\S]*?)<\/picture>/.exec(read(doc))
    assert.notEqual(picture, null, `${doc} carries a picture block`)
    const dark = [...picture[1].matchAll(/<source\b[^>]*\bmedia="\(prefers-color-scheme:\s*dark\)"[^>]*\bsrcset="([^"]+)"/g)]
      .map((match) => match[1])
    const light = /<img\b[^>]*\bsrc="([^"]+)"/.exec(picture[1])?.[1]
    assert.equal(dark.length, 1, `${doc} declares one dark-theme source`)
    assert.notEqual(light, undefined, `${doc} declares one light-theme image`)
    const images = [...dark, light]
    for (const url of images) {
      assert.equal(url.startsWith(raw), true, `${doc} uses the GitHub Raw cover URL: ${url}`)
      const local = url.slice(raw.length)
      assert.equal(local.startsWith('assets/'), true, `${doc} points at a local cover asset`)
      assert.equal(exists(local), true, `${doc} -> ${local} exists in the repository`)
      assert.equal(packaged(local), false, `${local} is kept out of the npm package`)
    }
  }
})
