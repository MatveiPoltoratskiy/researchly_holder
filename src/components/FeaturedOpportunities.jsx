import { useEffect, useRef } from 'react'
import { prefersReducedMotion, usePauseAnimationsOffscreen } from '../lib/motion'
import { CANADA_OPPORTUNITIES } from '../data/canadaOpportunities'
import { OrgLogo, iconForOrg } from './OrgLogo'
import { deadlineCellLabel } from '../lib/deadlineStatus'
import InterviewCta from './InterviewCta'

// A hand-picked, deliberately varied set of real records from the live dataset — different
// fields, levels, countries, price points, and (on purpose) different deadline states, so
// the strip itself demonstrates the deadline system rather than just listing programs.
// Looked up by id at render time, never copied, so an edit to the underlying record (a
// confirmed deadline landing, say) shows up here automatically with nothing to keep in sync.
const FEATURED_IDS = [
  'perimeter-issyp',
  'amgen-stanford',
  'umanitoba-science-usra',
  'sickkids-ssure',
  'natgeo-young-explorers-grant',
  'rockefeller-surf',
  'triumf-undergrad-coop',
  'shad-canada',
  'simons-summer-research-sbu',
  'mcgill-youth-biodiversity',
]
const FEATURED = FEATURED_IDS.map((id) => CANADA_OPPORTUNITIES.find((o) => o.id === id)).filter(Boolean)

function opportunityType(o) {
  if (o.isGrant) return 'Grant / Award'
  if (o.availability === 'academic-year') return 'Academic-Year Program'
  if (o.availability === 'year-round') return 'Year-Round Program'
  return 'Summer Program'
}

function FeaturedCard({ o }) {
  return (
    // routes into the interview (same mode-picker modal as every other "start" entry
    // point on the site) rather than straight to /opportunities — this strip is a
    // teaser, so the click should feed the funnel, not just browse
    <InterviewCta className="feature-card">
      <div className="feature-card-head">
        <div className="feature-card-badge">
          <OrgLogo org={o.org} url={o.url} iconId={iconForOrg(o.org)} />
        </div>
        <span className="feature-card-type">{opportunityType(o)}</span>
      </div>
      <h3 className="feature-card-name">{o.name}</h3>
      <div className="feature-card-org">{o.org}</div>
      <div className="feature-card-meta">
        <span className="feature-card-meta-item">
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-pin" /></svg>
          <span className="feature-card-meta-text">{o.locationLabel}</span>
        </span>
        <span className="feature-card-meta-item">
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-calendar" /></svg>
          <span className="feature-card-meta-text">{deadlineCellLabel(o)}</span>
        </span>
      </div>
      <span className="feature-card-go">See if it fits you <span aria-hidden="true">&rarr;</span></span>
    </InterviewCta>
  )
}

const SPEED_PX_PER_SEC = 32
const CARD_STEP = 342 // card width (320) + gap (22), used by the arrow buttons
const IDLE_MS = 3500 // manual control hands back to auto-drift after this long untouched

export default function FeaturedOpportunities() {
  // three identical copies back to back, so both the auto-drift and manual scrolling can wrap forever
  const looped = [...FEATURED, ...FEATURED, ...FEATURED]

  const scrollerRef = useRef(null)
  const trackRef = useRef(null)
  const sectionRef = useRef(null)
  const ctl = useRef({ w: 0, manual: false, idleTimer: null })
  usePauseAnimationsOffscreen(sectionRef)

  useEffect(() => {
    const sc = scrollerRef.current
    const track = trackRef.current
    if (!sc || !track) return
    const c = ctl.current
    const reduce = prefersReducedMotion()

    // Auto mode = a pure CSS transform animation on the track: runs on the compositor, no script
    // per frame, pauses on hover / while the page scrolls / when off-screen (see index.css).
    // Manual mode (wheel, arrows, touch) = native scrolling of the wrapper, and hands back to auto
    // after IDLE_MS, resuming from exactly where the student left it.
    function measure() {
      c.w = track.scrollWidth / 3
      if (!c.w) return
      track.style.setProperty('--rt-w', `${c.w}px`)
      track.style.setProperty('--rt-dur', `${c.w / SPEED_PX_PER_SEC}s`)
      if (!c.manual) sc.scrollLeft = c.w
    }

    function currentOffset() {
      // how far the first visible card is from the start of the strip, in either mode
      const tx = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 || 0
      return sc.scrollLeft - tx
    }

    function toManual() {
      if (c.manual || !c.w) {
        clearTimeout(c.idleTimer)
        c.idleTimer = setTimeout(toAuto, IDLE_MS)
        return
      }
      const pos = currentOffset()
      c.manual = true
      track.classList.remove('is-auto')
      track.style.transform = 'none'
      sc.scrollLeft = pos
      clearTimeout(c.idleTimer)
      c.idleTimer = setTimeout(toAuto, IDLE_MS)
    }

    function toAuto() {
      if (reduce || !c.w) return
      const pos = (((sc.scrollLeft - c.w) % c.w) + c.w) % c.w
      c.manual = false
      track.style.transform = ''
      track.style.animationDelay = `${-(pos / c.w) * (c.w / SPEED_PX_PER_SEC)}s`
      track.classList.remove('is-auto')
      void track.offsetWidth // restart the animation from the new offset
      track.classList.add('is-auto')
      sc.scrollLeft = c.w
    }

    function wrap() {
      if (!c.manual || !c.w) return
      if (sc.scrollLeft >= c.w * 2) sc.scrollLeft -= c.w
      else if (sc.scrollLeft <= 0) sc.scrollLeft += c.w
    }
    function onScroll() {
      if (c.manual) wrap()
    }
    function onWheel(e) {
      // vertical wheel over the strip scrolls it sideways; real horizontal gestures stay native
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) {
        toManual()
        return
      }
      e.preventDefault()
      toManual()
      sc.scrollLeft += e.deltaY
    }
    function onTouch() {
      toManual()
    }

    measure()
    if (!reduce) track.classList.add('is-auto')
    window.addEventListener('resize', measure)
    sc.addEventListener('scroll', onScroll, { passive: true })
    sc.addEventListener('wheel', onWheel, { passive: false })
    sc.addEventListener('touchstart', onTouch, { passive: true })
    sc.addEventListener('pointerdown', onTouch, { passive: true })
    c.toManual = toManual
    return () => {
      clearTimeout(c.idleTimer)
      window.removeEventListener('resize', measure)
      sc.removeEventListener('scroll', onScroll)
      sc.removeEventListener('wheel', onWheel)
      sc.removeEventListener('touchstart', onTouch)
      sc.removeEventListener('pointerdown', onTouch)
    }
  }, [])

  function step(dir) {
    const sc = scrollerRef.current
    if (!sc) return
    ctl.current.toManual?.()
    sc.scrollBy({ left: dir * CARD_STEP, behavior: 'smooth' })
  }

  return (
    <section className="reviews-section" ref={sectionRef}>
      <div className="reviews-head">
        <p className="reviews-kicker"><i aria-hidden="true" className="rk-pix" /><span>Peek at what&rsquo;s waiting for you</span><i aria-hidden="true" className="rk-pix" /></p>
      </div>

      <div className="reviews-row">
        <button type="button" className="reviews-arrow reviews-arrow--prev" aria-label="Previous opportunities" onClick={() => step(-1)}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>

        <div
          className="reviews-track-wrap"
          ref={scrollerRef}
        >
          <div className="reviews-track" ref={trackRef}>
            {looped.map((o, i) => (
              <FeaturedCard key={`${o.id}-${i}`} o={o} />
            ))}
          </div>
        </div>

        <button type="button" className="reviews-arrow reviews-arrow--next" aria-label="Next opportunities" onClick={() => step(1)}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>

    </section>
  )
}
