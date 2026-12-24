/**
 * The ONE eligibility + relevance implementation, used by the explorer, the detail modal, My
 * Opportunities and the voice interview (replaces the old scoreOpportunity/computeMatchScore pair
 * that disagreed with each other).
 *
 * Two stages:
 *   1. Eligibility (lib/eligibility.js): can this student apply at their exact level? A hard gate.
 *   2. Relevance: how well does an eligible listing fit what they told us? `fit` is a 0-100 number
 *      used ONLY to order results. It is never shown as a percentage, because it is a heuristic,
 *      not a calibrated probability.
 *
 * Only signals the student actually gave count. Weights are renormalised over the signals present,
 * so skipping location doesn't cap everyone's score, and the maximum is always exactly 100.
 * Unknown data (cost, deadline, coordinates) earns a neutral ratio, never a penalty.
 */
import { normalizeProfile } from './profile.js'
import { eligibilityFor, levelRangeText, LEVEL_LABEL } from './eligibility.js'

// the dataset's focus taxonomy vs the interview's field list: closest honest tag
export const FIELD_TO_FOCUS = {
  biology: 'biology',
  'pre-med': 'pre-med',
  chemistry: 'chemistry',
  physics: 'physics',
  neuroscience: 'neuroscience',
  engineering: 'physics',
  mathematics: 'mathematics',
  'computer-science': 'computer-science',
  psychology: 'psychology',
  'environmental-science': 'environmental-science',
  humanitarian: 'humanitarian',
}

const FOCUS_DISPLAY = {
  'pre-med': 'Pre-Med',
  'computer-science': 'Computer Science',
  'environmental-science': 'Environmental Science',
}
const focusName = (t) => FOCUS_DISPLAY[t] || t.charAt(0).toUpperCase() + t.slice(1)

export const WEIGHTS = { interests: 45, location: 20, format: 10, pay: 10, timeline: 5, quality: 10 }

export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/** interview field ids -> dataset focus tags, in the student's order, de-duplicated */
export function interestTags(profile) {
  const out = []
  for (const id of profile?.interests || []) {
    const tag = FIELD_TO_FOCUS[id]
    if (tag && !out.includes(tag)) out.push(tag)
  }
  return out
}

/**
 * Score one listing for one profile.
 * Returns { fit, eligibility, reasons, allReasons }. `reasons` are plain facts about the listing
 * and the profile ("Open to Grade 10"), each traceable to a stored field.
 */
export function scoreOpportunity(o, rawProfile) {
  const p = normalizeProfile(rawProfile) || normalizeProfile({})
  const eligibility = eligibilityFor(o, p.level)
  const parts = [] // { key, ratio, reason? }

  // interests: primary > secondary > nothing; a listing tagged with several picks edges ahead
  const tags = interestTags(p)
  if (tags.length) {
    const hits = tags.filter((t) => o.focus.includes(t))
    let ratio = 0.1
    let reason = null
    if (hits.length) {
      const primaryHit = hits[0] === tags[0]
      ratio = primaryHit ? 1 : Math.min(0.9, 0.65 + 0.1 * (hits.length - 1))
      reason = primaryHit
        ? `It's tagged ${focusName(tags[0])}, your top interest${hits.length > 1 ? `, plus ${hits.slice(1).map(focusName).join(' and ')}` : ''}`
        : `It's tagged ${hits.map(focusName).join(' and ')}, one of your interests`
    }
    parts.push({ key: 'interests', ratio, reason, weight: WEIGHTS.interests })
  }

  // location: remote-only, distance from the student, or nothing asked
  if (p.remoteOnly) {
    const ratio = o.mode === 'remote' ? 1 : o.mode === 'hybrid' ? 0.6 : 0.1
    parts.push({ key: 'location', ratio, reason: o.mode === 'remote' ? "It's fully remote, as you asked" : null, weight: WEIGHTS.location })
  } else if (p.locationCoords) {
    if (o.lat != null && o.lon != null) {
      const km = distanceKm(p.locationCoords.lat, p.locationCoords.lon, o.lat, o.lon)
      const ratio = km < 60 ? 1 : km < 250 ? 0.65 : km < 800 ? 0.35 : 0.1
      const from = p.location ? ` from ${p.location}` : ''
      parts.push({
        key: 'location',
        ratio,
        reason: km < 250 ? `It's about ${Math.round(km)} km${from}` : null,
        weight: WEIGHTS.location,
      })
    } else {
      parts.push({ key: 'location', ratio: o.mode === 'remote' ? 0.6 : 0.4, reason: null, weight: WEIGHTS.location }) // unknown, neutral
    }
  }

  // format (only if chosen as a preference)
  if (p.oppType.length) {
    const hit =
      (p.oppType.includes('summer-program') && o.availability === 'summer') ||
      (p.oppType.includes('year-round-program') && (o.availability === 'year-round' || o.availability === 'academic-year')) ||
      (p.oppType.includes('research-internship') && !o.isDirectory)
    parts.push({ key: 'format', ratio: hit ? 1 : 0.25, reason: hit ? "It's the format you asked for" : null, weight: WEIGHTS.format })
  }

  // compensation / cost (only if chosen); unknown cost is NOT a "no"
  if (p.paidPref === 'paid-only') {
    parts.push({ key: 'pay', ratio: o.paid ? 1 : 0.1, reason: o.paid ? (o.stipend ? `It pays $${o.stipend.toLocaleString()}` : "It's paid") : null, weight: WEIGHTS.pay })
  } else if (p.paidPref === 'free-to-attend') {
    const ratio = o.cost === 0 ? 1 : o.cost == null ? 0.5 : 0
    parts.push({ key: 'pay', ratio, reason: o.cost === 0 ? "It's free to attend" : null, weight: WEIGHTS.pay })
  }

  // timeline (only if chosen): a confirmed deadline inside the chosen month; unknown stays neutral
  if (p.applyStart && p.applyEnd) {
    let ratio = 0.5
    let reason = null
    if (o.deadline) {
      const inside = o.deadline >= p.applyStart && o.deadline <= p.applyEnd
      ratio = inside ? 1 : 0.4
      if (inside) reason = 'Its deadline falls in your chosen month'
    }
    parts.push({ key: 'timeline', ratio, reason, weight: WEIGHTS.timeline })
  }

  // data quality: always counted, small
  parts.push({ key: 'quality', ratio: o.confidence === 'high' ? 1 : o.confidence === 'medium' ? 0.6 : 0.3, reason: null, weight: WEIGHTS.quality })

  const total = parts.reduce((s, x) => s + x.weight, 0)
  const fit = Math.round((parts.reduce((s, x) => s + x.ratio * x.weight, 0) / total) * 100)

  const reasons = []
  if (eligibility.status === 'eligible') reasons.push({ w: 100, text: `You qualify: open to ${levelRangeText(o.levels)}` })
  for (const x of parts.slice().sort((a, b) => b.ratio * b.weight - a.ratio * a.weight)) {
    if (x.reason) reasons.push({ w: x.ratio * x.weight, text: x.reason })
  }
  if (!reasons.length) {
    if (o.paid) reasons.push({ w: 0, text: o.stipend ? `It pays $${o.stipend.toLocaleString()}` : "It's paid" })
    else if (o.cost === 0) reasons.push({ w: 0, text: "It's free to attend" })
    else reasons.push({ w: 0, text: `It's open to ${levelRangeText(o.levels) || 'students at several levels'}` })
  }
  const texts = reasons.map((r) => r.text)
  return { fit, eligibility, reasons: texts.slice(0, 3), allReasons: texts }
}

const CONF_RANK = { high: 0, medium: 1, low: 2 }

/** Deterministic order: fit, then data quality, then a known deadline, then name. Never school prestige. */
export function compareScored(a, b) {
  if (b.fit !== a.fit) return b.fit - a.fit
  const ca = CONF_RANK[a.o.confidence] ?? 3
  const cb = CONF_RANK[b.o.confidence] ?? 3
  if (ca !== cb) return ca - cb
  if (Boolean(a.o.deadline) !== Boolean(b.o.deadline)) return a.o.deadline ? -1 : 1
  return a.o.name.localeCompare(b.o.name)
}

/**
 * Eligibility gate + relevance sort. Ineligible listings are removed from the main results (they
 * only ever appear in a separate "plan for later" area); unknown-eligibility ones stay, flagged.
 * Returns [{ o, fit, eligibility, reasons }].
 */
export function rankForProfile(list, rawProfile) {
  return list
    .map((o) => ({ o, ...scoreOpportunity(o, rawProfile) }))
    .filter((x) => x.eligibility.status !== 'ineligible')
    .sort(compareScored)
}

/** Listings the student can't apply to yet at their level, with the level(s) that WOULD qualify. */
export function planForLater(list, rawProfile) {
  const p = normalizeProfile(rawProfile)
  if (!p?.level) return []
  return list
    .filter((o) => eligibilityFor(o, p.level).status === 'ineligible')
    .map((o) => ({ o, needs: levelRangeText(o.levels) }))
}

// translates a profile into the explorer's own filter shape (see OpportunityExplorer)
export function explorerFiltersFromAnswers(raw) {
  const p = normalizeProfile(raw) || normalizeProfile({})
  const tags = interestTags(p)
  return {
    focus: tags.length ? tags : null,
    level: p.level ? (p.level.startsWith('hs') ? 'hs' : 'undergrad') : 'all',
    exactLevel: p.level,
    cost: p.paidPref === 'free-to-attend' ? ['free'] : [],
    stipendOnly: p.paidPref === 'paid-only',
    locationCoords: p.remoteOnly ? null : p.locationCoords || null,
  }
}

export function explorerHandoffFromAnswers(raw) {
  const p = normalizeProfile(raw)
  return { filters: explorerFiltersFromAnswers(p), answers: p }
}

export { LEVEL_LABEL }
