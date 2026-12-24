import { useEffect, useMemo, useRef, useState } from 'react'
import { CANADA_OPPORTUNITIES } from '../data/canadaOpportunities'
import { FIELDS } from '../data/fields'
import OpportunityMap from './OpportunityMap'
import FeedbackPrompt from './FeedbackPrompt'
import SymbolField from './SymbolField'
import { OrgLogo, iconForOrg, domainFromUrl } from './OrgLogo'
import { peekInterviewFilters, clearInterviewFilters } from '../lib/interviewHandoff'
import { scoreOpportunity, compareScored, planForLater, interestTags, FIELD_TO_FOCUS } from '../lib/matchOpportunities'
import { resolveMatchScore } from '../lib/matchScore'
import { loadProfile, saveProfile, normalizeProfile } from '../lib/profile'
import { eligibilityFor, levelRangeText, LEVEL_LABEL } from '../lib/eligibility'
import { useSavedOpportunities, SAVE_STATUSES } from '../lib/savedOpportunities'
import { useDeadlineReminders } from '../lib/deadlineReminders'
import { deadlineCellLabel, deadlineCellSource } from '../lib/deadlineStatus'
import { useLocalStorageStateWithExpiry } from '../lib/storage'
import { Link } from '../lib/router'
import { burstConfettiAtPoint } from '../lib/confetti'
import { prefersReducedMotion } from '../lib/motion'

const SORTS = {
  recommended: { label: 'Best for your interests & location', fn: null },
  'best-match': { label: 'Best match', fn: null },
  name: { label: 'Name (A–Z)', fn: (a, b) => a.name.localeCompare(b.name) },
  verified: {
    label: 'Verified first',
    fn: (a, b) => (CONFIDENCE_RANK[b.confidence] ?? 0) - (CONFIDENCE_RANK[a.confidence] ?? 0),
  },
}
const CONFIDENCE_RANK = { high: 2, medium: 1, low: 0 }

const FIELD_META = {
  'pre-med': { label: 'Pre-Med', cls: 'opp-tag--premed' },
  biology: { label: 'Biology', cls: 'opp-tag--bio' },
  chemistry: { label: 'Chemistry', cls: 'opp-tag--chem' },
  physics: { label: 'Physics', cls: 'opp-tag--physics' },
  neuroscience: { label: 'Neuroscience', cls: 'opp-tag--neuro' },
  mathematics: { label: 'Mathematics', cls: 'opp-tag--math' },
  'computer-science': { label: 'Computer Science', cls: 'opp-tag--cs' },
  psychology: { label: 'Psychology', cls: 'opp-tag--psych' },
  'environmental-science': { label: 'Environmental Science', cls: 'opp-tag--envsci' },
  humanitarian: { label: 'Humanitarian & Social Impact', cls: 'opp-tag--humanitarian' },
}
const FIELD_ORDER = ['pre-med', 'biology', 'chemistry', 'physics', 'neuroscience', 'mathematics', 'computer-science', 'psychology', 'environmental-science', 'humanitarian']
const LIVE_FIELD_SET = new Set(FIELD_ORDER)

const MODE_LABEL = { 'in-person': 'In person', remote: 'Remote', hybrid: 'Hybrid' }
const AVAILABILITY_LABEL = { summer: 'Summer', 'year-round': 'Year-round', 'academic-year': 'Academic year' }

// "big name" recommendation matcher: Ivy League + peer-prestige US schools, plus the
// specific Canadian names most students in this age group already recognize. Maps to a
// canonical short name, AND doubles as the fixed display-priority order for the "Big names"
// row below (earlier in this list = shown first). This exists because several of these
// schools have many rows each (U of T alone has ~9 department-level pages), so naively
// taking "the first 8 matches in dataset order" silently fills the whole row with whichever
// school happens to have the most entries in the underlying CSV, never even reaching
// Harvard/Stanford/Yale/MIT — picking one card per named school here guarantees every big
// name on this list gets a slot, regardless of how many rows it happens to have.
const BIG_NAME_SCHOOLS = [
  ['Harvard', /harvard/i],
  ['Stanford', /stanford university/i],
  ['MIT', /massachusetts institute of technology|(^|\W)mit(\W|$)/i],
  ['Yale', /yale university/i],
  ['Princeton', /princeton university/i],
  ['Columbia', /columbia university/i],
  ['UPenn', /university of pennsylvania/i],
  ['Johns Hopkins', /johns hopkins/i],
  ['Caltech', /california institute of technology|caltech/i],
  ['Cornell', /cornell university/i],
  ['Brown', /brown university/i],
  ['Dartmouth', /dartmouth/i],
  ['U of T', /university of toronto/i],
  ['McGill', /mcgill university/i],
  ['UBC', /university of british columbia/i],
]
function bigNameSchool(org = '') {
  return BIG_NAME_SCHOOLS.find(([, pattern]) => pattern.test(org))?.[0] || null
}

// hand-picked for being small, unusual, or otherwise not-the-obvious-choice, rather than
// derived from any field in the data. A deliberate curation, not an algorithm.
const NICHE_IDS = [
  'triumf-undergrad-coop',
  'seed2stem-icord-ubc',
  'rockefeller-ssrp',
  'cshl-urp',
  'perimeter-issyp',
  'xavier-pelletier-bccancer',
  'rice-physics-reu',
  'broad-summer-scholars',
  'mcgill-youth-biodiversity',
  'carleton-dsri',
  'magee-womens-hs',
  'ila-dalhousie-scholarship',
]
const NICHE_RANK = new Map(NICHE_IDS.map((id, i) => [id, i]))
const BIG_NAME_RANK = new Map(BIG_NAME_SCHOOLS.map(([school], i) => [school, i]))

function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// the small badge shown directly on a card in the main list — reuses the same big-name/
// niche categorization that drives the "Recommended for you" sort, so a card's badge and
// its position in that sort always agree
export function recommendTagFor(o) {
  const school = bigNameSchool(o.org)
  if (school) return school
  if (NICHE_RANK.has(o.id)) return 'Niche pick'
  return null
}

function levelRangeLabel(levels) {
  const hs = levels.filter((l) => l.startsWith('hs')).map((l) => l.split('-')[1])
  const ug = levels.filter((l) => l.startsWith('ugrad'))
  const parts = []
  if (hs.length) {
    parts.push(hs.length > 1 ? `Gr. ${hs[0]}–${hs[hs.length - 1]}` : `Gr. ${hs[0]}`)
  }
  if (ug.length) parts.push(ug.length === 4 ? 'Undergrad' : 'Undergrad (early)')
  return parts.join(' · ')
}

// deadlineCellLabel/deadlineCellSource (imported above from ../lib/deadlineStatus) are the
// one place "what does the deadline cell say" is decided — real deadline, rolling, closed
// with whatever's known about reopening, or genuinely unconfirmed — so the card, this
// modal, and the Deadlines tab can never show contradictory text for the same record.

function payLabel(o) {
  if (!o.paid) return 'Unpaid'
  if (o.stipend) return `Paid · $${o.stipend.toLocaleString()}`
  return 'Paid'
}

// distinct from payLabel above: this is what the STUDENT pays to attend (tuition/fee),
// not what they receive — the two are unrelated (a program can pay a stipend AND still
// have no attendance cost, or vice versa), so they get their own line.
function costLabel(o) {
  if (o.cost === 0) return 'Free to attend'
  if (o.cost != null && o.cost > 0) return `Costs $${o.cost.toLocaleString()} to attend`
  return null
}

// bookmark toggle + (once saved) a status picker — the one control that turns a plain
// card into a pipeline entry. Its own click handler stops propagation so using it never
// also triggers the card's "select + open detail" click behavior.
function SaveControl({ id, saved }) {
  const status = saved.statusOf(id)

  return (
    <div className="opp-save-control" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={`opp-save-btn ${status ? 'is-saved' : ''}`}
        onClick={(e) => {
          const wasSaved = Boolean(status)
          saved.toggle(id)
          if (!wasSaved) burstConfettiAtPoint(e.clientX, e.clientY, 22)
        }}
        aria-pressed={Boolean(status)}
        aria-label={status ? 'Remove from My Opportunities' : 'Save to My Opportunities'}
        title={status ? 'Remove from My Opportunities' : 'Save to My Opportunities'}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <use href={status ? '#icon-bookmark-filled' : '#icon-bookmark'} />
        </svg>
      </button>
      {status && (
        <select
          className="opp-save-status"
          value={status}
          onChange={(e) => saved.setStatus(id, e.target.value)}
          aria-label="Pipeline status"
        >
          {SAVE_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

// deadline-reminder bell — only rendered when the opportunity actually has a deadline.
// One click adds or removes it from the Deadlines tab immediately, same directness as the
// bookmark button right next to it — no calendar picker in the way. Shown on every card,
// not just ones with a confirmed deadline: most listings in this dataset don't have one yet,
// and the Deadlines tab itself is exactly where a visitor would want to keep an eye on an
// opportunity until its date firms up — it shows "Not confirmed" there rather than a date.
// Exporting to an actual calendar app is a separate, secondary action available from the
// Deadlines tab itself, once something is already being tracked there.
function ReminderControl({ id, reminders }) {
  const active = reminders.has(id)

  return (
    <button
      type="button"
      className={`opp-reminder-btn ${active ? 'is-active' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        reminders.toggle(id)
      }}
      aria-pressed={active}
      aria-label={active ? 'Remove from Deadlines tab' : 'Add to Deadlines tab'}
      title={active ? 'Remove from Deadlines tab' : 'Add to Deadlines tab'}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
        <use href={active ? '#icon-bell-filled' : '#icon-bell'} />
      </svg>
    </button>
  )
}

// Eligibility badge + expandable "why you're seeing this". No percentage: the score only orders
// results, it isn't a calibrated probability, so it is never shown as one.
function EligibilityBadge({ eligibility, open, onToggle }) {
  const ok = eligibility.status === 'eligible'
  return (
    <button
      type="button"
      className={`opp-match-badge opp-elig ${ok ? 'is-eligible' : 'is-unknown'} ${open ? 'is-open' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      aria-expanded={open}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <use href={ok ? '#icon-badge-check' : '#icon-calendar'} />
      </svg>
      {ok ? 'You qualify' : 'Needs confirmation'}
      <svg className={`opp-match-chevron ${open ? 'is-open' : ''}`} width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <use href="#icon-chevron-down" />
      </svg>
    </button>
  )
}

// exported so the My Opportunities page can render visually identical cards (same
// component, not a re-implementation) instead of drifting out of sync over time
export function OpportunityCard({ o, selected, onSelect, onOpenDetail, cardRef, recommendTag, saved, reminders, profile, mapContext = true }) {
  const primary = FIELD_ORDER.find((f) => o.focus.includes(f)) || o.focus[0]
  const [whyOpen, setWhyOpen] = useState(false)
  const score = useMemo(() => resolveMatchScore(o, { profile }), [o, profile])

  // clicking anywhere on the card selects it (highlights it + pans the map to its pin) and
  // opens the full detail modal, except the actual "View program" link, which should just
  // follow through as normal
  function handleCardClick(e) {
    if (e.target.closest('a')) return
    onSelect(o.id)
    onOpenDetail(o.id)
  }

  return (
    <article
      ref={cardRef}
      className={`opp-card ${selected ? 'is-selected' : ''}`}
      onClick={handleCardClick}
    >
      <span className="opp-card-select-hint">
        {mapContext ? (selected ? 'Selected, shown on map' : 'Click to locate on map') : 'Click for full details'}
      </span>
      <div className="opp-card-body">
        <div className="opp-card-head">
          <div className={`opp-badge ${FIELD_META[primary]?.cls || ''}`}>
            <OrgLogo org={o.org} url={o.url} iconId={iconForOrg(o.org)} />
          </div>
          <div className="opp-card-heading">
            <h3 className="opp-title">{o.name}</h3>
            <div className="opp-org">{o.org}</div>
            {score.showEligibility && (
              <EligibilityBadge eligibility={score.eligibility} open={whyOpen} onToggle={() => setWhyOpen((v) => !v)} />
            )}
          </div>
          <div className="opp-card-actions">
            {reminders && (
              <ReminderControl id={o.id} reminders={reminders} />
            )}
            <SaveControl id={o.id} saved={saved} />
          </div>
        </div>

        <p className="opp-blurb">{o.blurb}</p>

        <div className="opp-detail-row">
          <span className="opp-detail-item">
            <span className="opp-detail-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <use href="#icon-dollar" />
              </svg>
            </span>
            {payLabel(o)}
          </span>
          {costLabel(o) && (
            <span className="opp-detail-item">
              <span className="opp-detail-icon">
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                  <use href={o.cost === 0 ? '#icon-people' : '#icon-dollar'} />
                </svg>
              </span>
              {costLabel(o)}
            </span>
          )}
          <span className="opp-detail-item">
            <span className="opp-detail-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <use href="#icon-calendar" />
              </svg>
            </span>
            {o.deadline ? `Deadline ${deadlineCellLabel(o)}` : deadlineCellLabel(o)}
          </span>
          {o.locationLabel && (
            <span className="opp-detail-item">
              <span className="opp-detail-icon">
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                  <use href="#icon-pin" />
                </svg>
              </span>
              {o.locationLabel}
            </span>
          )}
          <span className="opp-detail-item">
            <span className="opp-detail-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <use href="#icon-grad-cap" />
              </svg>
            </span>
            {o.org}
          </span>
        </div>

        <div className="opp-tags">
          {o.focus.map((f) =>
            FIELD_META[f] ? (
              <span key={f} className={`opp-tag ${FIELD_META[f].cls}`}>
                {FIELD_META[f].label}
              </span>
            ) : null
          )}
          <span className="opp-tag opp-tag--muted">{levelRangeLabel(o.levels)}</span>
          {o.equityNote && <span className="opp-tag opp-tag--equity">{o.equityNote}</span>}
          {o.isGrant && <span className="opp-tag opp-tag--grant">Financial Grant/Award</span>}
          {recommendTag && <span className="opp-tag opp-tag--recommend">{recommendTag}</span>}
        </div>

        <div className="opp-foot">
          {o.url ? (
            <a className="opp-link" href={o.url} target="_blank" rel="noreferrer">
              View program →
            </a>
          ) : (
            <span className="opp-link opp-link--disabled">No official link yet</span>
          )}
        </div>

        {whyOpen && score.hasProfile && (
          <div className="opp-match-why" onClick={(e) => e.stopPropagation()}>
            <div className="opp-match-why-head">Why you&rsquo;re seeing this</div>
            {score.eligibility.status === 'unknown' && (
              <p className="opp-match-why-empty">
                This listing doesn&rsquo;t state which grades or years it accepts, so check the official page to confirm you can apply.
              </p>
            )}
            {score.reasons.length > 0 && (
              <ul className="opp-match-why-list">
                {score.reasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

function MajorsFilter({ activeFields, toggleField }) {
  const [open, setOpen] = useState(true)
  // live majors first, "Soon" ones pushed to the bottom — sort is stable so within each
  // group the original FIELDS order (tier-1 first, etc) is preserved
  const orderedFields = useMemo(
    () => [...FIELDS].sort((a, b) => (LIVE_FIELD_SET.has(b.id) ? 1 : 0) - (LIVE_FIELD_SET.has(a.id) ? 1 : 0)),
    []
  )

  return (
    <div className="opp-side-section">
      <button
        type="button"
        className="opp-side-heading"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        Majors
        <svg width="16" height="16" className={`opp-chevron ${open ? 'is-open' : ''}`} aria-hidden="true">
          <use href="#icon-chevron-down" />
        </svg>
      </button>
      <div className={`opp-collapse ${open ? '' : 'is-closed'}`}>
        <div className="opp-collapse-inner">
          <div className="opp-major-list">
            {orderedFields.map((f) => {
              const live = LIVE_FIELD_SET.has(f.id)
              const checked = live && activeFields.has(f.id)
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`opp-major-row ${live ? '' : 'is-soon'} ${checked ? 'is-checked' : ''}`}
                  onClick={() => live && toggleField(f.id)}
                  disabled={!live}
                >
                  <span className="opp-major-check" aria-hidden="true">
                    {checked && (
                      <svg width="10" height="8" viewBox="0 0 10 8">
                        <path
                          d="M1 4.2 3.6 6.8 9 1.2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className="opp-major-label">{f.label}</span>
                  {!live && <span className="opp-major-soon">Soon</span>}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export function OpportunityDetailModal({ o, onClose, profile, saved, reminders }) {
  // Escape-to-close, and lock page scroll while open so the backdrop reads as modal, not
  // just an overlapping card
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  // same single scorer the card uses, so the list and the modal always agree
  const score = resolveMatchScore(o, { profile })
  const eligibilityRow = !score.hasProfile
    ? null
    : score.eligibility.status === 'eligible'
      ? ['Your eligibility', `You qualify at ${LEVEL_LABEL[profile.level] || 'your level'}`, `Open to ${levelRangeText(o.levels)}`]
      : ['Your eligibility', 'Needs confirmation', "This listing doesn't state which grades or years it accepts"]

  // a confirmed deadline (or a confirmed rolling-admissions policy) always names the exact
  // page it was read off — this is the paper trail a "did you just make that up" question
  // gets checked against, so it's surfaced right next to the date, not buried in the data file
  const deadlineSource = deadlineCellSource(o)
  const deadlineCaption = deadlineSource ? `${deadlineSource.prefix} ${domainFromUrl(deadlineSource.url)} →` : null

  const details = [
    ['Application deadline', deadlineCellLabel(o), deadlineCaption, deadlineSource?.url],
    ['Program dates', AVAILABILITY_LABEL[o.availability] || o.availability],
    ['Eligibility', levelRangeLabel(o.levels) || 'Not confirmed'],
    ['Cost to attend', costLabel(o) || 'Not confirmed'],
    ['Stipend / pay', payLabel(o)],
    ...(eligibilityRow ? [eligibilityRow] : []),
  ]

  return (
    <div className="opp-modal-backdrop" onClick={onClose}>
      <div className="opp-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="opp-modal-close" onClick={onClose} aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <div className="opp-modal-header">
          <div className="opp-modal-eyebrow">
            {o.focus.map((f) => FIELD_META[f]?.label).filter(Boolean).join(' · ')}
          </div>
          <div className="opp-modal-title-row">
            <div className="opp-modal-logo">
              <OrgLogo org={o.org} url={o.url} iconId={iconForOrg(o.org)} />
            </div>
            <div>
              <h2 className="opp-modal-title">{o.name}</h2>
              <div className="opp-modal-org">{o.org}</div>
            </div>
          </div>
        </div>

        <div className="opp-modal-status-row">
          {o.locationLabel && <span className="opp-modal-status-item">{o.locationLabel}</span>}
          <span className="opp-modal-status-item">{MODE_LABEL[o.mode] || o.mode}</span>
          {reminders && (
            <ReminderControl id={o.id} reminders={reminders} />
          )}
          <SaveControl id={o.id} saved={saved} />
        </div>

        <p className="opp-modal-blurb">{o.blurb}</p>

        <div className="opp-modal-grid">
          {details.map(([label, value, caption, captionHref]) => (
            <div key={label} className="opp-modal-cell">
              <div className="opp-modal-cell-label">{label}</div>
              <div className="opp-modal-cell-value">{value}</div>
              {caption && captionHref ? (
                <a className="opp-modal-cell-caption opp-modal-cell-caption--link" href={captionHref} target="_blank" rel="noreferrer">
                  {caption}
                </a>
              ) : (
                caption && <div className="opp-modal-cell-caption">{caption}</div>
              )}
            </div>
          ))}
        </div>

        <div className="opp-tags opp-modal-tags">
          {o.focus.map((f) =>
            FIELD_META[f] ? (
              <span key={f} className={`opp-tag ${FIELD_META[f].cls}`}>
                {FIELD_META[f].label}
              </span>
            ) : null
          )}
          {o.equityNote && <span className="opp-tag opp-tag--equity">{o.equityNote}</span>}
          {o.isGrant && <span className="opp-tag opp-tag--grant">Financial Grant/Award</span>}
        </div>

        {o.url ? (
          <a className="opp-modal-cta" href={o.url} target="_blank" rel="noreferrer">
            View program
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M7 17 17 7M9 7h8v8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        ) : (
          <div className="opp-modal-cta opp-modal-cta--disabled">No official link yet</div>
        )}
      </div>
    </div>
  )
}

const PERSISTED_FILTER_KEYS = ['rsly_opp_active_fields', 'rsly_opp_level', 'rsly_opp_cost_filters', 'rsly_opp_stipend_only']

export default function OpportunityExplorer() {
  // read once per mount (not per module load, so a second visit within the same SPA
  // session — after the handoff below has cleared it — correctly falls back to
  // defaults instead of replaying a stale first-visit snapshot forever)
  const [interviewHandoff] = useState(() => {
    const handoff = peekInterviewFilters()
    // a just-completed interview must win over whatever filter state an earlier visit
    // (this tab session, or a genuine return visit up to 30 days ago — see
    // useLocalStorageStateWithExpiry) left saved — otherwise every filter hook below
    // finds an existing stored value for its key and uses THAT instead of ever running
    // its own handoff-aware initializer, so a fresh interview's answers silently get
    // ignored (this is what let "All levels" and every major stay checked even right
    // after specifying real preferences).
    if (handoff) {
      try {
        PERSISTED_FILTER_KEYS.forEach((k) => localStorage.removeItem(k))
      } catch {
        // localStorage unavailable — the filter hooks below will fall back to their own
        // defaults regardless, same as everywhere else in this file
      }
    }
    return handoff
  })
  // the canonical student profile: from the interview handoff if there is one, otherwise whatever
  // an earlier visit saved. Eligibility and ranking both read this single object.
  const [profile, setProfileState] = useState(() => normalizeProfile(interviewHandoff?.answers) || loadProfile())
  function updateProfile(patch) {
    setProfileState((prev) => {
      const next = normalizeProfile({ ...(prev || {}), ...patch })
      saveProfile(next)
      return next
    })
  }
  // Filters persist in localStorage (not just across a reload, across an actual return
  // visit — closing the tab, coming back next week) for up to 30 days, so a visitor who
  // customized their view once doesn't land back on generic defaults every time — but
  // still expires on its own rather than remembering someone's choices indefinitely. A
  // fresh interview handoff always wins over whatever was saved, per the clearing above.
  const [activeFields, setActiveFields] = useLocalStorageStateWithExpiry(
    'rsly_opp_active_fields',
    () => (interviewHandoff?.filters?.focus?.length ? new Set(interviewHandoff.filters.focus) : new Set(FIELD_ORDER)),
    { serialize: (s) => JSON.stringify([...s]), deserialize: (raw) => new Set(JSON.parse(raw)) }
  )
  const [level, setLevel] = useLocalStorageStateWithExpiry('rsly_opp_level', () => interviewHandoff?.filters?.level || 'all')
  const [costFilters, setCostFilters] = useLocalStorageStateWithExpiry(
    'rsly_opp_cost_filters',
    () => new Set(interviewHandoff?.filters?.cost || []),
    { serialize: (s) => JSON.stringify([...s]), deserialize: (raw) => new Set(JSON.parse(raw)) }
  )
  const [equityOnly, setEquityOnly] = useLocalStorageStateWithExpiry('rsly_opp_equity_only', false)
  // separate from costFilters (free/costs-money-to-attend) — whether a program pays the
  // student a stipend is an unrelated field (o.paid) from whether attending costs them
  // money (o.cost), so "Paid only" in the interview needs its own filter, not a third
  // option OR'd into the cost-to-attend set (that would show stipend-paying results OR
  // free-to-attend results instead of narrowing to both, which isn't what either checkbox
  // means on its own)
  const [stipendOnly, setStipendOnly] = useLocalStorageStateWithExpiry(
    'rsly_opp_stipend_only',
    () => Boolean(interviewHandoff?.filters?.stipendOnly)
  )
  // format preference now lives here (it used to be an interview question): 'summer' and/or
  // 'year-round' (which also covers academic-year programs); empty = any
  const [formats, setFormats] = useState(() => {
    const t = interviewHandoff?.answers?.oppType || []
    const out = new Set()
    if (t.includes('summer-program')) out.add('summer')
    if (t.includes('year-round-program')) out.add('year-round')
    return out
  })
  const saved = useSavedOpportunities()
  const reminders = useDeadlineReminders()
  const [sortKey, setSortKey] = useLocalStorageStateWithExpiry('rsly_opp_sort_key', 'recommended')
  const [userLocation, setUserLocation] = useState(() => interviewHandoff?.filters?.locationCoords || null)
  const [locationStatus, setLocationStatus] = useState(() =>
    interviewHandoff?.filters?.locationCoords ? 'granted' : 'idle'
  )
  const [selectedId, setSelectedId] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [shownCount, setShownCount] = useState(() => CANADA_OPPORTUNITIES.length)
  const [countShimmer, setCountShimmer] = useState(false)
  // one-time "glitch" reveal for the big header count on first paint — separate from the
  // filter-driven shimmer above (that one re-triggers on every toggle; this one only ever
  // plays once, landing on the true initial count before the shimmer logic takes over)
  const [countIntro, setCountIntro] = useState(() => ({
    active: !prefersReducedMotion(),
    value: CANADA_OPPORTUNITIES.length,
    phase: 'settled',
    tick: 0,
  }))
  const listScrollRef = useRef(null)
  const cardRefs = useRef(new Map())
  const shimmerTimeoutRef = useRef(null)

  useEffect(() => {
    if (!countIntro.active) return
    const finalValue = CANADA_OPPORTUNITIES.length
    function randomDecoy() {
      let n
      do {
        n = Math.max(1, Math.round(finalValue * (0.45 + Math.random() * 1.1)))
      } while (n === finalValue)
      return n
    }
    let cancelled = false
    const timeouts = []
    const decoys = [randomDecoy(), randomDecoy(), randomDecoy()]
    const STEP_MS = 150
    decoys.forEach((n, i) => {
      timeouts.push(
        setTimeout(() => {
          if (cancelled) return
          setCountIntro((prev) => ({ ...prev, value: n, phase: 'glitching', tick: prev.tick + 1 }))
        }, STEP_MS * (i + 1))
      )
    })
    const settleAt = STEP_MS * (decoys.length + 1)
    timeouts.push(
      setTimeout(() => {
        if (cancelled) return
        setCountIntro((prev) => ({ ...prev, value: finalValue, phase: 'settled', tick: prev.tick + 1 }))
      }, settleAt)
    )
    // hands off to the normal shownCount/countShimmer rendering only after the settle
    // animation has actually finished playing (550ms, matching count-glitch-settle below)
    // — flipping `active` any earlier would swap the render branch mid-animation and cut
    // the landing bounce short
    timeouts.push(
      setTimeout(() => {
        if (!cancelled) setCountIntro((prev) => ({ ...prev, active: false }))
      }, settleAt + 560)
    )
    return () => {
      cancelled = true
      timeouts.forEach(clearTimeout)
    }
    // deliberately empty deps — this is a mount-once intro, not tied to filter state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // clicking a card should only pan the MAP to that location, never move the page/list
  // itself (the card is already right there under the cursor). Selecting from the map is
  // different: that pin's card might be scrolled out of view in the list, so that path
  // still brings it into view. scrollIntoView({block:'center'}) was previously called
  // unconditionally here and re-centered the card even when it didn't need to move,
  // which is exactly the unwanted "whole page repositions" jump.
  function selectOpportunity(id, { scrollCardIntoView = false } = {}) {
    setSelectedId((prev) => (prev === id ? null : id))
    if (scrollCardIntoView) {
      cardRefs.current.get(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  // triggered directly from filter clicks (not a state-watching effect) so it only ever
  // fires from a real user interaction, never on mount or on an unrelated re-render. The
  // results panel scrolls internally now, so this scrolls THAT panel back to top rather
  // than the page
  function scrollToResults() {
    listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // major changes get a deliberate ~200ms "recalculating" beat on the count instead of an
  // instant swap: shownCount holds the OLD value until the shimmer finishes, then jumps to
  // whatever filtered.length is at that moment (read via the ref below, never stale)
  function triggerCountShimmer() {
    setCountShimmer(true)
    clearTimeout(shimmerTimeoutRef.current)
    shimmerTimeoutRef.current = setTimeout(() => {
      setShownCount(filteredLenRef.current)
      setCountShimmer(false)
    }, 200)
  }

  function toggleField(f) {
    setActiveFields((prev) => {
      const next = new Set(prev)
      if (next.has(f)) {
        if (next.size > 1) next.delete(f)
      } else {
        next.add(f)
      }
      return next
    })
    triggerCountShimmer()
    scrollToResults()
  }

  function selectLevel(key) {
    setLevel(key)
    scrollToResults()
  }

  // "free" and "costs money" are independent on/off toggles rather than a single
  // free<->paid switch: both off shows everything (incl. unconfirmed cost), turning one
  // on isolates it, turning both on shows either (excludes only unknown-cost records)
  function toggleCostFilter(key) {
    setCostFilters((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
    scrollToResults()
  }

  // purely descriptive, not editorial: shows only listings whose own official
  // eligibility rules restrict who may apply (e.g. "Black students only", "HBCU
  // students only") — the same equityNote already surfaced as a card tag, just
  // filterable now. No stance taken on the policy itself, just a way to find them.
  function toggleEquityFilter() {
    setEquityOnly((prev) => !prev)
    scrollToResults()
  }

  function toggleFormat(key) {
    setFormats((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
    scrollToResults()
  }

  function toggleStipendFilter() {
    setStipendOnly((prev) => !prev)
    scrollToResults()
  }

  // powers the "Recommended for you" sort: big-name/near-you ranking needs real
  // coordinates, which only the browser's own Geolocation API can give us here (no
  // geocoding service or API key wired up for this prototype)
  function requestLocation() {
    if (!navigator.geolocation) {
      setLocationStatus('unsupported')
      return
    }
    setLocationStatus('loading')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude })
        setLocationStatus('granted')
      },
      () => setLocationStatus('denied'),
      { timeout: 8000 }
    )
  }

  // the profile the scorer actually uses: the student's own interests narrowed to the majors still
  // ticked on this page, plus the best location we have (their typed city, else geolocation)
  const scoringProfile = useMemo(() => {
    if (!profile) return null
    const stillActive = profile.interests.filter((id) => activeFields.has(FIELD_TO_FOCUS[id]))
    return {
      ...profile,
      interests: stillActive.length ? stillActive : profile.interests,
      locationCoords: profile.locationCoords || userLocation || null,
    }
  }, [profile, activeFields, userLocation])

  const filtered = useMemo(() => {
    const list = CANADA_OPPORTUNITIES.filter((o) => {
      const fieldMatch = o.focus.some((f) => activeFields.has(f))
      if (!fieldMatch) return false

      if (level !== 'all') {
        const levelMatch =
          level === 'hs' ? o.levels.some((l) => l.startsWith('hs')) : o.levels.some((l) => l.startsWith('ugrad'))
        if (!levelMatch) return false
      }

      if (costFilters.size > 0) {
        const isFree = o.cost === 0
        const isPaidToAttend = o.cost != null && o.cost > 0
        const matchesFree = costFilters.has('free') && isFree
        const matchesPaid = costFilters.has('paid') && isPaidToAttend
        if (!matchesFree && !matchesPaid) return false
      }

      if (equityOnly && !o.equityNote) return false

      if (stipendOnly && !o.paid) return false

      if (formats.size > 0) {
        const wantsSummer = formats.has('summer') && o.availability === 'summer'
        const wantsYear = formats.has('year-round') && (o.availability === 'year-round' || o.availability === 'academic-year')
        if (!wantsSummer && !wantsYear && o.availability !== 'both') return false
      }

      // hard eligibility: a listing that explicitly excludes the student's exact grade/year is
      // never shown as a current result (it appears under "Plan for later" instead). Listings that
      // don't state their levels stay, flagged "Needs confirmation".
      if (profile?.level && eligibilityFor(o, profile.level).status === 'ineligible') return false

      return true
    })

    if ((sortKey === 'recommended' || sortKey === 'best-match') && scoringProfile) {
      // one shared scorer: relevance among already-eligible listings, ties broken by data quality,
      // then a known deadline, then name. Never by school prestige.
      const scored = list.map((o) => ({ o, ...scoreOpportunity(o, scoringProfile) }))
      return scored.sort(compareScored).map((x) => x.o)
    }

    if (sortKey === 'recommended' || sortKey === 'best-match') {
      // no profile yet (visitor skipped discovery): lean on curation instead. Three tiers: big names
      // first, then the hand-picked niche list, then everything else; distance breaks ties once
      // location is known.
      return [...list].sort((a, b) => {
        const tierOf = (o) => (bigNameSchool(o.org) ? 0 : NICHE_RANK.has(o.id) ? 1 : 2)
        const tierA = tierOf(a)
        const tierB = tierOf(b)
        if (tierA !== tierB) return tierA - tierB

        if (tierA === 1) return (NICHE_RANK.get(a.id) ?? 99) - (NICHE_RANK.get(b.id) ?? 99)

        if (userLocation) {
          const da = a.lat != null ? distanceKm(userLocation.lat, userLocation.lon, a.lat, a.lon) : Infinity
          const db = b.lat != null ? distanceKm(userLocation.lat, userLocation.lon, b.lat, b.lon) : Infinity
          if (da !== db) return da - db
        }
        if (tierA === 0) {
          return (BIG_NAME_RANK.get(bigNameSchool(a.org)) ?? 99) - (BIG_NAME_RANK.get(bigNameSchool(b.org)) ?? 99)
        }
        return 0
      })
    }

    const sortFn = SORTS[sortKey]?.fn
    return sortFn ? [...list].sort(sortFn) : list
  }, [activeFields, level, costFilters, equityOnly, stipendOnly, formats, sortKey, userLocation, profile, scoringProfile])

  const filteredLenRef = useRef(filtered.length)
  filteredLenRef.current = filtered.length

  // level/cost/sort changes update the displayed count immediately as before. Only a
  // major toggle (via triggerCountShimmer above) intentionally holds it back
  useEffect(() => {
    if (!countShimmer) setShownCount(filtered.length)
  }, [filtered.length])

  useEffect(() => () => clearTimeout(shimmerTimeoutRef.current), [])

  // location is requested only when the student presses "Use my location" (no automatic prompt)

  // one-shot: the filters above were already read into state on mount, so the handoff
  // itself is consumed here and won't leak into a later, unrelated visit to this page
  useEffect(() => {
    clearInterviewFilters()
  }, [])

  function openDetail(id) {
    setDetailId(id)
  }

  const activeFieldLabels = FIELD_ORDER.filter((f) => activeFields.has(f)).map((f) => FIELD_META[f].label)

  // removable preference chips: everything currently narrowing the list, in one glanceable row
  const chips = []
  if (profile) {
    for (const id of profile.interests) {
      const tag = FIELD_TO_FOCUS[id]
      if (tag && activeFields.has(tag)) {
        chips.push({ key: `i-${id}`, label: FIELD_META[tag]?.label || id, onRemove: activeFields.size > 1 ? () => toggleField(tag) : null })
      }
    }
    if (profile.level) chips.push({ key: 'lvl', label: LEVEL_LABEL[profile.level] || profile.level, onRemove: () => updateProfile({ level: null }) })
    if (profile.location) chips.push({ key: 'loc', label: profile.location, onRemove: () => updateProfile({ location: '', locationCoords: null }) })
  }
  formats.forEach((f) => chips.push({ key: `f-${f}`, label: f === 'summer' ? 'Summer' : 'Year-round', onRemove: () => toggleFormat(f) }))
  costFilters.forEach((c) => chips.push({ key: `c-${c}`, label: c === 'free' ? 'Free to attend' : 'Costs money', onRemove: () => toggleCostFilter(c) }))
  if (stipendOnly) chips.push({ key: 'stipend', label: 'Pays a stipend', onRemove: toggleStipendFilter })

  // programs that explicitly exclude the student's exact level, shown apart (never as results),
  // with the level that WOULD qualify, so nothing relevant just silently vanishes
  const later = useMemo(() => {
    if (!profile?.level) return []
    const inScope = CANADA_OPPORTUNITIES.filter((o) => o.focus.some((f) => activeFields.has(f)))
    return planForLater(inScope, profile).slice(0, 8)
  }, [profile, activeFields])
  const detailOpportunity = detailId ? CANADA_OPPORTUNITIES.find((o) => o.id === detailId) : null

  return (
    <section className="opp-explorer opp-fixed-page">
      <div className="container opp-container opp-container--fill">
        <div className="opp-header">
          {/* a light version of the interview's ambient symbol field — scoped to just
              this header band, not the whole page, since the filters/list/map below are
              dense working UI where floating background text would fight for attention
              rather than just set a mood */}
          <div className="opp-header-symbol-field" aria-hidden="true">
            <SymbolField
              rows={3}
              cols={16}
              opacityRange={[0.1, 0.16]}
              fontSizeRange={[15, 24]}
              colors={['var(--symbol-tan)', 'var(--cover-dark)', 'var(--ribbon)', 'var(--gold)']}
            />
          </div>
          <div className="opp-header-top">
            <div className="opp-header-left">
              <div className="opp-header-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24">
                  <use href="#icon-search" />
                </svg>
              </div>
              <h1 className="opp-heading">
                We <em className="opp-heading-found">found</em>{' '}
                <span
                  key={countIntro.active ? `intro-${countIntro.tick}` : 'live'}
                  className={`opp-heading-count ${
                    countIntro.active
                      ? countIntro.phase === 'glitching'
                        ? 'is-glitching'
                        : 'is-settled'
                      : countShimmer
                        ? 'is-shimmer'
                        : ''
                  }`}
                >
                  {countIntro.active ? countIntro.value : shownCount}
                </span>{' '}
                <span className="opp-heading-word">
                  opportunit{shownCount === 1 ? 'y' : 'ies'}
                </span>
              </h1>
            </div>
            <div className="opp-header-actions">
              <Link className="opp-my-opportunities-link" to="/my-opportunities">
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                  <use href="#icon-bookmark" />
                </svg>
                My Opportunities
                {saved.totalSaved > 0 && <span className="opp-my-opportunities-count">{saved.totalSaved}</span>}
              </Link>
            </div>
          </div>
          <div className="opp-prioritized">
            <span>Prioritized for</span>
            {activeFieldLabels.map((label) => (
              <span key={label} className="opp-priority-pill">
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="opp-layout">
          <aside className="opp-sidebar">
            <MajorsFilter activeFields={activeFields} toggleField={toggleField} />

            <div className="opp-side-section">
              <div className="opp-side-heading opp-side-heading--static">Level</div>
              <div className="opp-level-col">
                {[
                  ['all', 'All levels'],
                  ['hs', 'High school'],
                  ['undergrad', 'Undergrad'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`opp-level-btn ${level === key ? 'is-active' : ''}`}
                    onClick={() => selectLevel(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="opp-side-section">
              <div className="opp-side-heading opp-side-heading--static">Your grade or year</div>
              <select
                className="opp-exact-level"
                value={profile?.level || ''}
                onChange={(e) => {
                  updateProfile({ level: e.target.value || null })
                  scrollToResults()
                }}
                aria-label="Change academic level"
              >
                <option value="">Any grade or year</option>
                <optgroup label="High school">
                  {['hs-9', 'hs-10', 'hs-11', 'hs-12'].map((id) => (
                    <option key={id} value={id}>{LEVEL_LABEL[id]}</option>
                  ))}
                </optgroup>
                <optgroup label="Undergraduate">
                  {['ugrad-1', 'ugrad-2', 'ugrad-3', 'ugrad-4'].map((id) => (
                    <option key={id} value={id}>{LEVEL_LABEL[id]}</option>
                  ))}
                </optgroup>
              </select>
              <p className="opp-exact-level-note">Programs that don&rsquo;t accept this level are tucked under &ldquo;Plan for later&rdquo;.</p>
            </div>

            <div className="opp-side-section">
              <div className="opp-side-heading opp-side-heading--static">Format</div>
              <div className="opp-major-list">
                {[
                  ['summer', 'Summer program'],
                  ['year-round', 'Year-round / school year'],
                ].map(([key, label]) => {
                  const checked = formats.has(key)
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`opp-major-row is-live ${checked ? 'is-checked' : ''}`}
                      onClick={() => toggleFormat(key)}
                    >
                      <span className="opp-major-check" aria-hidden="true">
                        {checked && (
                          <svg width="10" height="8" viewBox="0 0 10 8">
                            <path d="M1 4.2 3.6 6.8 9 1.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <span className="opp-major-label">{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="opp-side-section">
              <div className="opp-side-heading opp-side-heading--static">Cost to attend</div>
              <div className="opp-major-list">
                {[
                  ['free', 'Free'],
                  ['paid', 'Costs money'],
                ].map(([key, label]) => {
                  const checked = costFilters.has(key)
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`opp-major-row is-live ${checked ? 'is-checked' : ''}`}
                      onClick={() => toggleCostFilter(key)}
                    >
                      <span className="opp-major-check" aria-hidden="true">
                        {checked && (
                          <svg width="10" height="8" viewBox="0 0 10 8">
                            <path
                              d="M1 4.2 3.6 6.8 9 1.2"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </span>
                      <span className="opp-major-label">{label}</span>
                    </button>
                  )
                })}
                {/* its own independent toggle, not a third cost-to-attend option — whether
                    a program pays a stipend (o.paid) is unrelated to whether it costs the
                    student money to attend (o.cost), so this ANDs on top of the two above
                    instead of OR'ing into the same set */}
                <button
                  type="button"
                  className={`opp-major-row is-live ${stipendOnly ? 'is-checked' : ''}`}
                  onClick={toggleStipendFilter}
                >
                  <span className="opp-major-check" aria-hidden="true">
                    {stipendOnly && (
                      <svg width="10" height="8" viewBox="0 0 10 8">
                        <path
                          d="M1 4.2 3.6 6.8 9 1.2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className="opp-major-label">Pays a stipend</span>
                </button>
              </div>
            </div>

            {/* purely descriptive filter, not an endorsement either way — some listings
                restrict who's eligible to apply (their own official rules, not ours; see
                the "equity" tag already shown on individual cards below), this just makes
                that subset findable for a student checking what they specifically qualify for */}
            <div className="opp-side-section">
              <div className="opp-side-heading opp-side-heading--static">Eligibility</div>
              <div className="opp-major-list">
                <button
                  type="button"
                  className={`opp-major-row is-live ${equityOnly ? 'is-checked' : ''}`}
                  onClick={toggleEquityFilter}
                >
                  <span className="opp-major-check" aria-hidden="true">
                    {equityOnly && (
                      <svg width="10" height="8" viewBox="0 0 10 8">
                        <path
                          d="M1 4.2 3.6 6.8 9 1.2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className="opp-major-label">Diversity &amp; access programs</span>
                </button>
              </div>
            </div>
          </aside>

          <div className="opp-results">
            <div className="opp-list-toolbar">
              <label className="opp-sort">
                Sort by
                <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
                  {Object.entries(SORTS).map(([key, { label }]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {sortKey === 'recommended' && locationStatus !== 'granted' && (
                <button
                  type="button"
                  className="opp-locate-btn"
                  onClick={requestLocation}
                  disabled={locationStatus === 'loading'}
                >
                  {locationStatus === 'loading' ? 'Locating…' : '📍 Use my location'}
                </button>
              )}
              {sortKey === 'recommended' && locationStatus === 'denied' && (
                <span className="opp-locate-note">Location denied, showing general picks.</span>
              )}
              {sortKey === 'recommended' && locationStatus === 'unsupported' && (
                <span className="opp-locate-note">Location isn't supported here.</span>
              )}
            </div>
            {chips.length > 0 && (
              <div className="opp-chips" aria-label="Active preferences">
                {chips.map((c) => (
                  <span key={c.key} className="opp-chip">
                    {c.label}
                    {c.onRemove && (
                      <button type="button" className="opp-chip-x" onClick={c.onRemove} aria-label={`Remove ${c.label}`}>
                        <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
            <div ref={listScrollRef} className="opp-list-scroll">
              <div className="opp-list">
                {filtered.map((o) => (
                  <OpportunityCard
                    key={o.id}
                    o={o}
                    selected={o.id === selectedId}
                    onSelect={selectOpportunity}
                    onOpenDetail={openDetail}
                    recommendTag={recommendTagFor(o)}
                    saved={saved}
                    reminders={reminders}
                    profile={scoringProfile}
                    cardRef={(el) => {
                      if (el) cardRefs.current.set(o.id, el)
                      else cardRefs.current.delete(o.id)
                    }}
                  />
                ))}
                {filtered.length === 0 && (
                  <div className="opp-empty">
                    <p>No opportunities match this combination yet.</p>
                    <div className="opp-empty-actions">
                      {(formats.size > 0 || costFilters.size > 0 || stipendOnly || equityOnly) && (
                        <button
                          type="button"
                          className="opp-empty-reset"
                          onClick={() => {
                            setFormats(new Set())
                            setCostFilters(new Set())
                            setStipendOnly(false)
                            setEquityOnly(false)
                          }}
                        >
                          Clear format, cost and pay filters
                        </button>
                      )}
                      {activeFields.size < FIELD_ORDER.length && (
                        <button type="button" className="opp-empty-reset" onClick={() => setActiveFields(new Set(FIELD_ORDER))}>
                          Include every interest area
                        </button>
                      )}
                      {profile?.level && (
                        <button type="button" className="opp-empty-reset" onClick={() => updateProfile({ level: null })}>
                          Show programs for other grades or years
                        </button>
                      )}
                    </div>
                    <p className="opp-empty-note">Eligibility never gets relaxed for you automatically. Each option above changes only a preference you chose.</p>
                  </div>
                )}
                {later.length > 0 && (
                  <details className="opp-later">
                    <summary>Plan for later ({later.length}+)</summary>
                    <p className="opp-later-note">These don&rsquo;t accept {LEVEL_LABEL[profile.level]} students, so they&rsquo;re not in your results. Here&rsquo;s what each one needs.</p>
                    <ul>
                      {later.map(({ o, needs }) => (
                        <li key={o.id}>
                          <span className="opp-later-name">{o.name}</span>
                          <span className="opp-later-org">{o.org}</span>
                          <span className="opp-later-needs">Open to {needs}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
          </div>

          <div className="opp-map-col">
            <OpportunityMap
              opportunities={filtered}
              selectedId={selectedId}
              onSelect={(id) => selectOpportunity(id, { scrollCardIntoView: true })}
              userLocation={userLocation}
              locationStatus={locationStatus}
              onRequestLocation={requestLocation}
            />
          </div>
        </div>
      </div>

      {detailOpportunity && (
        <OpportunityDetailModal
          o={detailOpportunity}
          onClose={() => setDetailId(null)}
          profile={scoringProfile}
          saved={saved}
          reminders={reminders}
        />
      )}

      <FeedbackPrompt />
    </section>
  )
}
