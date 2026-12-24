/**
 * Eligibility comes BEFORE relevance. A listing is either one the student can apply to right now
 * ('eligible'), one we can't tell about ('unknown', shown as "needs confirmation"), or one that
 * explicitly excludes their level ('ineligible', hidden from the main results).
 * Missing data is never treated as a "no": a record with no level list is 'unknown', not excluded.
 */

export const LEVEL_LABEL = {
  'hs-9': 'Grade 9', 'hs-10': 'Grade 10', 'hs-11': 'Grade 11', 'hs-12': 'Grade 12',
  'ugrad-1': 'Year 1', 'ugrad-2': 'Year 2', 'ugrad-3': 'Year 3', 'ugrad-4': 'Year 4',
}

export function levelBucket(level) {
  if (!level) return 'all'
  return level.startsWith('hs') ? 'hs' : 'undergrad'
}

export function eligibilityFor(o, level) {
  if (!level) return { status: 'unknown', why: 'no-level' }
  if (!Array.isArray(o.levels) || o.levels.length === 0) return { status: 'unknown', why: 'no-listing-levels' }
  return o.levels.includes(level)
    ? { status: 'eligible', why: 'level-listed' }
    : { status: 'ineligible', why: 'level-not-listed' }
}

// "Grade 9–12", "Year 1–4", "Grade 11–12 and Year 1–2"
export function levelRangeText(levels = []) {
  const hs = levels.filter((l) => l.startsWith('hs-')).map((l) => l.split('-')[1])
  const ug = levels.filter((l) => l.startsWith('ugrad-')).map((l) => l.split('-')[1])
  const range = (arr, word) => (arr.length > 1 ? `${word} ${arr[0]}–${arr[arr.length - 1]}` : `${word} ${arr[0]}`)
  const parts = []
  if (hs.length) parts.push(range(hs, 'Grade'))
  if (ug.length) parts.push(range(ug, 'Year'))
  return parts.join(' and ')
}
