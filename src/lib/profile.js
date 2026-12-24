/**
 * The student profile: one canonical shape for interview answers, shared by the interview, the
 * explorer, My Opportunities and the scorer.
 *
 *   interests    field ids from data/fields.js, max 3, first = primary
 *   level        exact level id ('hs-9'..'hs-12', 'ugrad-1'..'ugrad-4') or null
 *   location / locationCoords / remoteOnly   all optional; "browse anywhere" = none of these
 *   oppType / paidPref / applyStart / applyEnd   optional refinements (voice interview and
 *                filters still set them); nothing here is required to see results
 *
 * Legacy answers (`field` instead of `interests`) are normalised, so older callers keep working.
 */

const KEY = 'rsly_profile'
export const MAX_INTERESTS = 3

export function normalizeProfile(raw) {
  if (!raw) return null
  const interests = [...(Array.isArray(raw.interests) ? raw.interests : raw.field ? [raw.field] : [])]
  const seen = new Set()
  const clean = interests.filter((i) => i && !seen.has(i) && seen.add(i)).slice(0, MAX_INTERESTS)
  return {
    interests: clean,
    level: raw.level || null,
    location: raw.location || '',
    locationCoords: raw.locationCoords || null,
    remoteOnly: Boolean(raw.remoteOnly),
    oppType: Array.isArray(raw.oppType) ? raw.oppType : [],
    paidPref: raw.paidPref || null,
    applyStart: raw.applyStart || null,
    applyEnd: raw.applyEnd || null,
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(normalizeProfile(profile)))
  } catch {
    // storage unavailable: the profile just lives for this visit
  }
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? normalizeProfile(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function clearProfile() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
