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
  assert.equal(manifest.license, 'MIT')
  assert.equal(manifest.author, 'j1n91')
  assert.match(manifest.repository.url, /github\.com\/j1n91\/dsh-cue/)
  assert.match(manifest.bugs.url, /github\.com\/j1n91\/dsh-cue/)
  assert.match(manifest.homepage, /github\.com\/j1n91\/dsh-cue/)
  assert.equal(typeof manifest.engines.dsh, 'string')
  assert.notEqual(manifest.engines.dsh, '')
  assert.equal(Array.isArray(manifest.keywords) && manifest.keywords.length > 0, true)
  assert.equal(manifest.keywords.length <= 10, true, 'keywords stay a short list, not a wall')
})

test('the changelog documents the version the manifest ships', () => {
  const heading = `## [${manifest.version}]`
  const lines = read('CHANGELOG.md').split('\n')
  assert.equal(
    lines.some((line) => line.startsWith(heading)),
    true,
    `CHANGELOG.md contains ${heading}`,
  )
})

test('every export points at a plain packaged path', () => {
  assert.equal(manifest.exports['./cordis.patch.yml'], './cordis.patch.yml')
  for (const [key, target] of Object.entries(manifest.exports)) {
    if (key === './package.json' || target.includes('*')) continue
    assert.equal(exists(target), true, `export ${key} -> ${target}`)
  }
})

test('the files whitelist covers runtime, docs, and nothing else', () => {
  const listed = manifest.files
  for (const required of ['index.js', 'client.js', 'lib', 'cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg', 'README.md', 'README.en.md', 'CHANGELOG.md', 'LICENSE']) {
    assert.equal(listed.includes(required), true, `files includes ${required}`)
  }
  for (const forbidden of ['test', 'test/', '.gitignore']) {
    assert.equal(listed.includes(forbidden), false, `files excludes ${forbidden}`)
  }
  for (const entry of listed) {
    if (entry.includes('*')) continue
    assert.equal(exists(entry), true, `packaged entry exists: ${entry}`)
  }
})

test('locale metadata names the capability, not the package', () => {
  for (const language of ['en', 'zh']) {
    const meta = JSON.parse(read(`locale/${language}.json`)).meta
    assert.equal(typeof meta.title, 'string')
    assert.notEqual(meta.title, manifest.name, `${language} title is human readable`)
    assert.equal(typeof meta.description, 'string')
    assert.equal(meta.description.length >= 40, true, `${language} description states the capability`)
    assert.match(meta.description, language === 'zh' ? /界面/ : /interface/i, `${language} description states the boundary`)
    assert.match(meta.description, /1\.2/, `${language} description states the grace window`)
    assert.match(meta.description, /macOS/i)
  }
})

test('each locale points at its own one-image detail document', () => {
  const expected = { en: 'docs/DETAIL.en.md', zh: 'docs/DETAIL.md' }
  for (const [language, detail] of Object.entries(expected)) {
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
    assert.equal(image[1].includes('://'), false, `${detail} uses a packaged image`)
    assert.equal(
      fs.existsSync(new URL(image[1], new URL(detail, root))),
      true,
      `${detail} -> ${image[1]}`,
    )
  }
})

test('the bundle manifest stays minimal and host-owned', () => {
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.bundle.platforms, undefined, 'macOS is documented, not gated')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.equal(manifest.dsh.client.inject, undefined, 'a listed package the Host cannot deliver parks the entry')
  assert.equal(manifest.dsh.compatibility, undefined, 'the compatibility map is no longer read')
})

test('the patch inserts exactly one row named dsh-cue', () => {
  const patch = read('cordis.patch.yml')
  assert.equal((patch.match(/- insert:/g) ?? []).length, 1)
  assert.match(patch, /id: dsh-cue/)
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
