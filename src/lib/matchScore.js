import { scoreOpportunity } from './matchOpportunities.js'

/**
 * Kept as a thin alias so every surface calls the same function: there is exactly one scorer now
 * (lib/matchOpportunities.js). `profile` is the canonical student profile (lib/profile.js).
 */
export function resolveMatchScore(o, { profile } = {}) {
  if (!profile) return { fit: null, eligibility: { status: 'unknown', why: 'no-profile' }, reasons: [], hasProfile: false, showEligibility: false }
  const r = scoreOpportunity(o, profile)
  // the eligibility badge only means something once the student has given an exact level
  return { ...r, hasProfile: true, showEligibility: Boolean(profile.level) }
}
