// Run with: node scripts/test-matching.mjs  (no dependencies)
import assert from 'node:assert/strict'
import { eligibilityFor, levelRangeText } from '../src/lib/eligibility.js'
import { normalizeProfile } from '../src/lib/profile.js'
import { scoreOpportunity, rankForProfile, planForLater, explorerFiltersFromAnswers, WEIGHTS } from '../src/lib/matchOpportunities.js'
import { CANADA_OPPORTUNITIES as ALL } from '../src/data/canadaOpportunities.js'

let n = 0
const t = (name, fn) => { fn(); n++; console.log('ok  ' + name) }
const rec = (over) => ({ id: 'x', name: 'X', org: 'Org', focus: ['biology'], levels: ['hs-10', 'hs-11'], mode: 'in-person', availability: 'summer', paid: false, cost: null, deadline: null, confidence: 'medium', ...over })

t('exact level is a hard gate', () => {
  assert.equal(eligibilityFor(rec(), 'hs-10').status, 'eligible')
  assert.equal(eligibilityFor(rec(), 'hs-9').status, 'ineligible')
  assert.equal(eligibilityFor(rec(), 'ugrad-1').status, 'ineligible')
})
t('missing level data is unknown, never excluded', () => {
  assert.equal(eligibilityFor(rec({ levels: [] }), 'hs-9').status, 'unknown')
  assert.equal(eligibilityFor(rec(), null).status, 'unknown')
})
t('rankForProfile removes ineligible listings', () => {
  const list = [rec({ id: 'a', levels: ['hs-9'] }), rec({ id: 'b', levels: ['hs-11'] }), rec({ id: 'c', levels: [] })]
  const out = rankForProfile(list, { interests: ['biology'], level: 'hs-9' }).map((x) => x.o.id)
  assert.deepEqual(out.sort(), ['a', 'c'])
  assert.equal(planForLater(list, { interests: ['biology'], level: 'hs-9' }).length, 1)
})
t('a Grade 9 student never sees a Grade 11-12 only program as a result', () => {
  const ranked = rankForProfile(ALL, { interests: ['biology'], level: 'hs-9' })
  assert.ok(ranked.length > 0)
  assert.ok(ranked.every((x) => x.o.levels.length === 0 || x.o.levels.includes('hs-9')))
})
t('weights sum to exactly 100 when every signal is present', () => {
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100)
})
t('fit is always within 0-100 and a perfect fit does not exceed it', () => {
  const o = rec({ focus: ['biology'], mode: 'remote', paid: true, stipend: 1000, cost: 0, confidence: 'high', deadline: '2027-03-15' })
  const full = { interests: ['biology'], level: 'hs-10', remoteOnly: true, oppType: ['summer-program'], paidPref: 'paid-only', applyStart: '2027-03-01', applyEnd: '2027-03-31' }
  const { fit } = scoreOpportunity(o, full)
  assert.ok(fit <= 100 && fit >= 95, 'perfect fit near 100, got ' + fit)
})
t('skipping optional signals does not cap the score', () => {
  const o = rec({ confidence: 'high' })
  const { fit } = scoreOpportunity(o, { interests: ['biology'], level: 'hs-10' })
  assert.ok(fit >= 85, 'got ' + fit)
})
t('unknown cost is neutral for free-to-attend, not zero', () => {
  const unknown = scoreOpportunity(rec({ cost: null }), { interests: ['biology'], level: 'hs-10', paidPref: 'free-to-attend' }).fit
  const costly = scoreOpportunity(rec({ cost: 500 }), { interests: ['biology'], level: 'hs-10', paidPref: 'free-to-attend' }).fit
  const free = scoreOpportunity(rec({ cost: 0 }), { interests: ['biology'], level: 'hs-10', paidPref: 'free-to-attend' }).fit
  assert.ok(free > unknown && unknown > costly)
})
t('primary interest outranks a secondary one', () => {
  const p = { interests: ['biology', 'chemistry'], level: 'hs-10' }
  const a = scoreOpportunity(rec({ focus: ['biology'] }), p).fit
  const b = scoreOpportunity(rec({ focus: ['chemistry'] }), p).fit
  const c = scoreOpportunity(rec({ focus: ['law'] }), p).fit
  assert.ok(a > b && b > c)
})
t('ties are broken by data quality then name, not prestige', () => {
  const list = [rec({ id: '1', name: 'Zed', org: 'MIT', confidence: 'low' }), rec({ id: '2', name: 'Alpha', org: 'Nowhere U', confidence: 'high' })]
  const out = rankForProfile(list, { interests: ['biology'], level: 'hs-10' })
  assert.equal(out[0].o.id, '2')
})
t('reasons are plain facts and never contain a percentage', () => {
  const { reasons } = scoreOpportunity(rec({ paid: true, stipend: 500 }), { interests: ['biology'], level: 'hs-10', paidPref: 'paid-only' })
  assert.ok(reasons.length > 0 && reasons.every((r) => !r.includes('%')))
})
t('legacy answers with `field` still normalise', () => {
  assert.deepEqual(normalizeProfile({ field: 'biology', level: 'hs-9' }).interests, ['biology'])
  assert.equal(normalizeProfile({ interests: ['a', 'b', 'c', 'd'] }).interests.length, 3)
})
t('explorer handoff keeps exact level and maps interests to tags', () => {
  const f = explorerFiltersFromAnswers({ interests: ['biology', 'engineering'], level: 'hs-10' })
  assert.deepEqual(f.focus, ['biology', 'physics'])
  assert.equal(f.exactLevel, 'hs-10')
  assert.equal(f.level, 'hs')
})
t('level range text', () => {
  assert.equal(levelRangeText(['hs-11', 'hs-12']), 'Grade 11–12')
  assert.equal(levelRangeText(['hs-12', 'ugrad-1', 'ugrad-2']), 'Grade 12 and Year 1–2')
})
console.log(`\n${n} tests passed`)
