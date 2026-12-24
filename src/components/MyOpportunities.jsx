import { useMemo, useState } from 'react'
import { Link } from '../lib/router'
import { CANADA_OPPORTUNITIES } from '../data/canadaOpportunities'
import { useSavedOpportunities, SAVE_STATUSES } from '../lib/savedOpportunities'
import { useDeadlineReminders } from '../lib/deadlineReminders'
import { deadlineCellLabel, countdownTargetDate } from '../lib/deadlineStatus'
import { useDeadlineCountdown } from '../lib/useDeadlineCountdown'
import CalendarPickerModal from './CalendarPickerModal'
import { OpportunityDetailModal } from './OpportunityExplorer'
import { OrgLogo, iconForOrg } from './OrgLogo'
import { FIELDS } from '../data/fields'
import { levelRangeText } from '../lib/eligibility'
import { loadProfile } from '../lib/profile'

const OPP_BY_ID = new Map(CANADA_OPPORTUNITIES.map((o) => [o.id, o]))
const STATUS_ORDER = SAVE_STATUSES.map((s) => s.id)

// whole days between today and whatever date this entry's countdown counts down to — a
// real deadline, or (see countdownTargetDate) an estimated reopening date — so an entry
// with only a month/year reopening estimate sorts by that estimate instead of always
// falling into the "no date at all" bucket below. null when there's truly nothing to rank by.
const DAY_MS = 24 * 60 * 60 * 1000
function daysUntilTarget(o) {
  const target = countdownTargetDate(o)
  if (!target) return null
  const now = new Date()
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.date - todayMidnight) / DAY_MS)
}

// deadline-reminder entries sort soonest-first, with anything already past pushed below
// every still-active one (most-recently-passed first within that group) — and anything
// with no rankable date at all pushed below even that; alphabetical among themselves for
// a stable order
function sortDeadlineEntries(entries) {
  const groupOf = (days) => (days === null ? 2 : days < 0 ? 1 : 0)
  return [...entries].sort((a, b) => {
    const da = daysUntilTarget(a.o)
    const db = daysUntilTarget(b.o)
    const ga = groupOf(da)
    const gb = groupOf(db)
    if (ga !== gb) return ga - gb
    if (ga === 2) return a.o.name.localeCompare(b.o.name)
    return ga === 1 ? db - da : da - db
  })
}

// compact row for the Deadlines tab — deliberately not a full OpportunityCard (no blurb,
// tags, or match score here; just what you need to triage an approaching deadline). Clicking
// the row opens the same detail modal every other list uses. The calendar icon is the only
// place the Google/Apple/Outlook/.ics picker lives now — adding to this tab (the bell, on
// any card) is a one-click, no-picker action, so exporting to a real calendar is a deliberate
// second step, not a requirement for just tracking a deadline here.
function DeadlineCard({ o, reminders, onOpenDetail, onOpenCalendarPicker }) {
  const countdown = useDeadlineCountdown(o)
  const isRolling = !o.deadline && o.deadlineStatus === 'rolling'
  // "closed, and there's nothing to count down to" — pattern/vague/no-info precisions, or
  // no next-opening info at all. countdown.diffDays is null in exactly this case (see
  // countdownTargetDate in deadlineStatus.js), so this stays in sync automatically instead
  // of re-deriving its own notion of "closed" that could drift from what the hook decided.
  const isClosedNoCountdown = !o.deadline && !isRolling && o.applicationStatus === 'closed' && countdown.diffDays === null
  const dateLabel = deadlineCellLabel(o)
  // the date label alone already says everything for rolling/closed-with-nothing-to-count/
  // fully-unconfirmed ("Rolling admissions", "Next opening not confirmed", "Deadline not
  // confirmed") — a second line only earns its place when there's an actual number to show
  const showCountdown = countdown.diffDays !== null
  const hasCalendar = Boolean(reminders.remindersMap[o.id]?.calendar)

  return (
    <article className={`deadline-card ${countdown.isPast || isClosedNoCountdown ? 'is-past' : ''}`}>
      <button type="button" className="deadline-card-main" onClick={() => onOpenDetail(o.id)}>
        <span className="deadline-card-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24"><use href="#icon-calendar" /></svg>
        </span>
        <span className="deadline-card-info">
          <span className="deadline-card-name">{o.name}</span>
          <span className="deadline-card-org">{o.org}</span>
        </span>
        <span className="deadline-card-status">
          <span className="deadline-card-date">{dateLabel}</span>
          {showCountdown && (
            <span className={`deadline-card-countdown ${countdown.cls} ${countdown.isEstimate ? 'is-estimate' : ''}`}>
              {countdown.label}
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        className={`deadline-card-calendar ${hasCalendar ? 'has-calendar' : ''}`}
        onClick={() => o.deadline && onOpenCalendarPicker(o.id)}
        disabled={!o.deadline}
        aria-label={hasCalendar ? 'Change calendar' : 'Add to calendar'}
        title={o.deadline ? (hasCalendar ? 'Change calendar' : 'Add to calendar') : 'Available once the deadline is confirmed'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
          <use href="#icon-calendar" />
        </svg>
      </button>
      <button
        type="button"
        className="deadline-card-remove"
        onClick={() => reminders.remove(o.id)}
        aria-label="Remove from Deadlines tab"
        title="Remove from Deadlines tab"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </article>
  )
}

const FIELD_LABEL = Object.fromEntries(FIELDS.map((f) => [f.id, f.label]))

// one row of the saved list: logo + program, interest, level, deadline, status picker, actions
function SavedRow({ entry, saved, reminders, onOpenDetail }) {
  const { o, status } = entry
  const [open, setOpen] = useState(false)
  const interest = FIELD_LABEL[o.focus[0]] || o.focus[0]
  const remind = reminders.has(o.id)

  return (
    <div className={`mo-row ${open ? 'is-open' : ''}`}>
      <div className="mo-row-main">
        <button type="button" className="mo-cell mo-program" onClick={() => onOpenDetail(o.id)}>
          <span className="mo-logo">
            <OrgLogo org={o.org} url={o.url} iconId={iconForOrg(o.org)} />
          </span>
          <span className="mo-program-text">
            <span className="mo-program-name">{o.name}</span>
            <span className="mo-program-org">{o.org}</span>
          </span>
        </button>
        <span className="mo-cell mo-interest" data-label="Interest">{interest}</span>
        <span className="mo-cell mo-level" data-label="Level">{levelRangeText(o.levels) || 'Not listed'}</span>
        <span className="mo-cell mo-deadline" data-label="Deadline">{deadlineCellLabel(o)}</span>
        <span className="mo-cell mo-status" data-label="Status">
          <select
            value={status}
            onChange={(e) => saved.setStatus(o.id, e.target.value)}
            aria-label={`Status of ${o.name}`}
            className={`mo-select is-${status}`}
          >
            {SAVE_STATUSES.map((st) => (
              <option key={st.id} value={st.id}>{st.label}</option>
            ))}
          </select>
        </span>
        <span className="mo-cell mo-actions">
          <button
            type="button"
            className={`mo-icon-btn ${remind ? 'is-on' : ''}`}
            onClick={() => reminders.toggle(o.id)}
            aria-pressed={remind}
            aria-label={remind ? 'Stop tracking this deadline' : 'Track this deadline'}
            title={remind ? 'Tracking deadline' : 'Track deadline'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><use href={remind ? '#icon-bell-filled' : '#icon-bell'} /></svg>
          </button>
          <button type="button" className="mo-icon-btn" onClick={() => saved.remove(o.id)} aria-label="Remove from my list" title="Remove">
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
          <button type="button" className={`mo-icon-btn mo-chev ${open ? 'is-open' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Show details">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-chevron-down" /></svg>
          </button>
        </span>
      </div>
      {open && (
        <div className="mo-expand">
          <p className="mo-blurb">{o.blurb}</p>
          <div className="mo-facts">
            <span>{o.paid ? (o.stipend ? `Pays $${o.stipend.toLocaleString()}` : 'Paid') : 'Unpaid'}</span>
            <span>{o.cost === 0 ? 'Free to attend' : o.cost > 0 ? `Costs $${o.cost.toLocaleString()}` : 'Cost not confirmed'}</span>
            {o.locationLabel && <span>{o.locationLabel}</span>}
          </div>
          <div className="mo-expand-actions">
            <button type="button" className="mo-link" onClick={() => onOpenDetail(o.id)}>Full details</button>
            {o.url && <a className="mo-link" href={o.url} target="_blank" rel="noreferrer">View program &rarr;</a>}
          </div>
        </div>
      )}
    </div>
  )
}

export default function MyOpportunities() {
  const saved = useSavedOpportunities()
  const reminders = useDeadlineReminders()
  const profile = useMemo(() => loadProfile(), [])
  const [statusFilter, setStatusFilter] = useState('all')
  const [detailId, setDetailId] = useState(null)
  const [reminderPickerId, setReminderPickerId] = useState(null)

  const savedEntries = useMemo(() => {
    const entries = Object.entries(saved.savedMap)
      .map(([id, status]) => ({ id, status, o: OPP_BY_ID.get(id) }))
      .filter((entry) => entry.o)
    entries.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
    return entries
  }, [saved.savedMap])

  const deadlineEntries = useMemo(() => {
    const entries = Object.keys(reminders.remindersMap)
      .map((id) => ({ id, o: OPP_BY_ID.get(id) }))
      .filter((entry) => entry.o)
    return sortDeadlineEntries(entries)
  }, [reminders.remindersMap])

  const visibleEntries =
    statusFilter === 'all' || statusFilter === 'deadlines'
      ? savedEntries
      : savedEntries.filter((entry) => entry.status === statusFilter)

  const upcoming = deadlineEntries.filter((e) => {
    const d = daysUntilTarget(e.o)
    return d !== null && d >= 0
  }).slice(0, 3)

  const detailOpportunity = detailId ? OPP_BY_ID.get(detailId) : null
  const reminderPickerOpportunity = reminderPickerId ? OPP_BY_ID.get(reminderPickerId) : null
  const chips = [
    ['all', 'All', saved.totalSaved],
    ...SAVE_STATUSES.map((st) => [st.id, st.label, saved.countsByStatus[st.id] || 0]),
    ['deadlines', 'Deadlines', reminders.totalReminders],
  ]

  return (
    <section className="mo-page">
      <div className="mo-wrap">
        <header className="mo-top">
          <Link className="mo-brand" to="/">Researchly</Link>
          <nav className="mo-nav">
            <Link to="/opportunities">Explore</Link>
            <span className="is-current">My list</span>
          </nav>
        </header>

        <div className="mo-grid">
          <div className="mo-main">
            <h1 className="mo-title">My Opportunities</h1>
            <p className="mo-sub">Your saved programs, all in one place.</p>

            {statusFilter === 'deadlines' ? (
              deadlineEntries.length === 0 ? (
                <div className="mo-empty">No deadlines tracked yet. Tap the bell on any program to follow its date.</div>
              ) : (
                <div className="deadline-list mo-deadlines">
                  {deadlineEntries.map((entry) => (
                    <DeadlineCard
                      key={entry.id}
                      o={entry.o}
                      reminders={reminders}
                      onOpenDetail={setDetailId}
                      onOpenCalendarPicker={setReminderPickerId}
                    />
                  ))}
                </div>
              )
            ) : visibleEntries.length === 0 ? (
              <div className="mo-empty">
                {saved.totalSaved === 0
                  ? 'Nothing saved yet. Tap the bookmark on any program and it shows up here.'
                  : 'Nothing with this status yet.'}
              </div>
            ) : (
              <div className="mo-table" role="table">
                <div className="mo-head" role="row">
                  <span>Program</span><span>Interest</span><span>Level</span><span>Deadline</span><span>Status</span><span />
                </div>
                {visibleEntries.map((entry) => (
                  <SavedRow key={entry.id} entry={entry} saved={saved} reminders={reminders} onOpenDetail={setDetailId} />
                ))}
              </div>
            )}

            <Link className="mo-continue" to="/opportunities">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-arrow" transform="rotate(180 12 12)" /></svg>
              Continue exploring
            </Link>
          </div>

          <aside className="mo-side">
            <h2 className="mo-side-title">Next deadlines</h2>
            <p className="mo-side-sub">Tap the bell on a program to follow its date here.</p>
            <div className="mo-bell" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="92" height="92" shapeRendering="crispEdges">
                <rect x="7" y="1" width="2" height="1" fill="#C4511A" />
                <rect x="6" y="2" width="4" height="1" fill="#E8702A" /><rect x="5" y="3" width="6" height="1" fill="#E8702A" />
                <rect x="4" y="4" width="8" height="5" fill="#F4A24E" /><rect x="4" y="4" width="2" height="5" fill="#FFC98A" />
                <rect x="3" y="9" width="10" height="2" fill="#F4A24E" /><rect x="2" y="11" width="12" height="1" fill="#E8702A" />
                <rect x="7" y="12" width="2" height="2" fill="#C4511A" />
              </svg>
            </div>
            {upcoming.length === 0 ? (
              <p className="mo-none">No dates coming up.</p>
            ) : (
              <ul className="mo-upcoming">
                {upcoming.map(({ o }) => (
                  <li key={o.id}>
                    <button type="button" onClick={() => setDetailId(o.id)}>
                      <span className="mo-up-name">{o.name}</span>
                      <span className="mo-up-date">{deadlineCellLabel(o)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="mo-chips-title">Your list</h3>
            <div className="mo-chips">
              {chips.map(([id, label, count]) => (
                <button key={id} type="button" className={`mo-chip ${statusFilter === id ? 'is-on' : ''}`} onClick={() => setStatusFilter(id)}>
                  {label}<b>{count}</b>
                </button>
              ))}
            </div>

            <Link className="mo-cta" to="/opportunities">Find more programs</Link>
            <p className="mo-private">Only you can see this list.</p>
          </aside>
        </div>
      </div>

      {detailOpportunity && (
        <OpportunityDetailModal
          o={detailOpportunity}
          onClose={() => setDetailId(null)}
          profile={profile}
          saved={saved}
          reminders={reminders}
        />
      )}

      {reminderPickerOpportunity && (
        <CalendarPickerModal
          o={reminderPickerOpportunity}
          pageUrl={`${window.location.origin}/opportunities`}
          onClose={() => setReminderPickerId(null)}
          onPicked={(calendar) => {
            reminders.add(reminderPickerId, calendar)
            setReminderPickerId(null)
          }}
        />
      )}
    </section>
  )
}
