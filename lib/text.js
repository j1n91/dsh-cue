/**
 * Plain text for notification bodies.
 *
 * Assistant replies and failure messages reach the notification as one line of prose:
 * Markdown syntax is removed, whitespace is collapsed, and long text is cut at a
 * natural boundary. Both functions are pure and import nothing, so `node --test` loads
 * this module without the Host's module resolution.
 */

/** Longest excerpt a notification body ever carries, in Unicode code points. */
export const EXCERPT_LIMIT = 180

/**
 * Boundary tiers, most preferred first. Within one tier the latest mark in the second
 * half wins, so a sentence end is not replaced by a later space in the same sentence.
 */
const BOUNDARIES = [
  ['。', '！', '？', '. ', '! ', '? '],
  ['；', '，'],
  [' '],
]

/** Trailing punctuation removed before the ellipsis, so a cut never reads as `。…`. */
const TRAILING_PUNCTUATION = /[。．.，,；;：:、]+$/u

/**
 * Strip Markdown syntax and collapse whitespace so the body is plain text a person can
 * read at notification size.
 * @param {string} input - raw assistant or failure text.
 * @returns {string} single-line plain text.
 */
export function plainText(input) {
  return String(input ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    // A reply cut at the output limit can end inside a fence: drop the unterminated tail.
    .replace(/```[^]*$/g, ' ')
    .replace(/~~~[^]*$/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Only a real tag is removed: `<` must open one, so `x < 10 且 y > 20` survives intact.
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|>\s?)\s+/gm, '')
    .replace(/(\*\*|__|~~|`)([^]*?)\1/g, (match, delimiter, inner, offset, whole) => {
      if (delimiter === '__') {
        // CommonMark does not open or close `__` inside a word: leave identifiers such
        // as `snake__case__name` intact while still removing real bold markers.
        const before = whole[offset - 1]
        const after = whole[offset + match.length]
        if ((before !== undefined && /[A-Za-z0-9_]/.test(before))
          || (after !== undefined && /[A-Za-z0-9_]/.test(after))) return match
      }
      return inner
    })
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Cut a string at a natural boundary near the limit.
 * @param {string} text - already plain text.
 * @returns {string} the text, or its natural head plus an ellipsis.
 */
export function excerpt(text) {
  const characters = [...text]
  if (characters.length <= EXCERPT_LIMIT) return text
  const head = characters.slice(0, EXCERPT_LIMIT).join('')
  let boundary = -1
  for (const tier of BOUNDARIES) {
    let candidate = -1
    for (const mark of tier) candidate = Math.max(candidate, head.lastIndexOf(mark))
    if (candidate >= Math.floor(EXCERPT_LIMIT * 0.5)) {
      boundary = candidate
      break
    }
  }
  const cut = boundary >= Math.floor(EXCERPT_LIMIT * 0.5)
    ? head.slice(0, boundary + 1).trimEnd()
    : head.trimEnd()
  const kept = cut.replace(TRAILING_PUNCTUATION, '')
  return `${kept === '' ? cut : kept}…`
}
