import assert from 'node:assert/strict'
import test from 'node:test'

import { EXCERPT_LIMIT, excerpt, plainText } from '../lib/text.js'

test('removes Markdown syntax and collapses whitespace', () => {
  assert.equal(plainText('# Title\n\n**bold** and [link](https://example.com)'), 'Title bold and link')
  assert.equal(plainText('<b>hi</b> `code` ~~gone~~'), 'hi code gone')
  assert.equal(plainText('line one\n\n\nline two'), 'line one line two')
  assert.equal(plainText('   '), '')
  assert.equal(plainText(undefined), '')
})

test('drops code blocks entirely', () => {
  assert.equal(plainText('```js\nconst a = 1\n```'), '')
  assert.equal(plainText('~~~\nnoise\n~~~'), '')
  assert.equal(excerpt(plainText('```js\nexport const value = 1\n```')), '')
})

test('drops an unterminated fence left by a truncated reply', () => {
  assert.equal(plainText('Here is the code:\n```js\nconst a = 1'), 'Here is the code:')
  assert.equal(plainText('Explain ~~~\nnoise'), 'Explain')
  assert.equal(plainText('```js\nconst a = 1'), '')
})

test('keeps text at or under the limit unchanged', () => {
  const atLimit = '字'.repeat(EXCERPT_LIMIT)
  assert.equal(excerpt(atLimit), atLimit)
  assert.equal(excerpt('Short reply.'), 'Short reply.')
  assert.equal(excerpt(''), '')
})

test('cuts long text at a natural boundary and marks the cut once', () => {
  const cjk = '这是一段说明。'.repeat(40)
  const cut = excerpt(cjk)
  assert.equal(cut.endsWith('…'), true)
  assert.equal(cut.endsWith('。…'), false, 'the kept sentence end is not followed by a second ellipsis')
  assert.equal(cut.startsWith('这是一段说明。'), true)
  assert.equal([...cut].length <= EXCERPT_LIMIT + 1, true)
})

test('prefers a sentence boundary in English text', () => {
  const text = 'The quick brown fox jumps over the lazy dog. '.repeat(6)
  const cut = excerpt(text)
  assert.equal(cut.endsWith('…'), true)
  assert.equal(cut.endsWith('.…'), false)
  assert.equal(cut.includes('lazy dog'), true)
})

test('falls back to a hard cut when no late boundary exists', () => {
  const solid = '字'.repeat(240)
  assert.equal(excerpt(solid), `${'字'.repeat(EXCERPT_LIMIT)}…`)
})

test('counts surrogate pairs as one character', () => {
  const emoji = '🙂'.repeat(240)
  const cut = excerpt(emoji)
  assert.equal([...cut].length, EXCERPT_LIMIT + 1)
  assert.equal(cut, `${'🙂'.repeat(EXCERPT_LIMIT)}…`)
})

test('never leaves punctuation as the whole kept excerpt', () => {
  const punctuation = '。'.repeat(240)
  const cut = excerpt(punctuation)
  assert.equal(cut.length > 1, true)
  assert.equal(cut.endsWith('…'), true)
})
