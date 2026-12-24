import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/motion'
import { CANADA_OPPORTUNITIES } from '../data/canadaOpportunities'
import { OrgLogo, iconForOrg } from './OrgLogo'
import { deadlineCellLabel } from '../lib/deadlineStatus'
import { Link } from '../lib/router'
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

export default function FeaturedOpportunities() {
  // three copies back to back: the scroller always starts on the middle copy and silently jumps
  // by one copy's width at either end, so it scrolls forever in both directions
  const looped = [...FEATURED, ...FEATURED, ...FEATURED]

  const scrollerRef = useRef(null)
  const sectionRef = useRef(null)
  const setWidthRef = useRef(0) // px width of ONE copy of the cards
  const posRef = useRef(0) // our own fractional scroll position (scrollLeft rounds to whole px)
  const lastSetRef = useRef(0)
  const holdUntilRef = useRef(0) // auto-drift stays off until this timestamp after the visitor touches it
  const hoverRef = useRef(false)
  const offscreenRef = useRef(false)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => { offscreenRef.current = !entry.isIntersecting },
      { rootMargin: '100px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const sc = scrollerRef.current
    if (!sc) return
    function measure() {
      const w = sc.scrollWidth / 3
      setWidthRef.current = w
      if (w && (sc.scrollLeft < w * 0.5 || sc.scrollLeft > w * 2.5)) {
        sc.scrollLeft = w
        posRef.current = w
        lastSetRef.current = w
      }
    }
    measure()
    window.addEventListener('resize', measure)

    function wrap() {
      const w = setWidthRef.current
      if (!w) return
      if (sc.scrollLeft >= w * 2) { sc.scrollLeft -= w; posRef.current = sc.scrollLeft }
      else if (sc.scrollLeft <= 0) { sc.scrollLeft += w; posRef.current = sc.scrollLeft }
      lastSetRef.current = sc.scrollLeft
    }
    function onScroll() {
      // a jump bigger than what our own drift wrote means the visitor scrolled (wheel, trackpad,
      // drag, arrows): adopt that position and hold the drift off for a moment
      if (Math.abs(sc.scrollLeft - lastSetRef.current) > 2) {
        posRef.current = sc.scrollLeft
        holdUntilRef.current = performance.now() + 2600
      }
      wrap()
    }
    function onWheel(e) {
      // vertical wheel over the strip scrolls it sideways; real horizontal gestures are left native
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      sc.scrollLeft += e.deltaY
      holdUntilRef.current = performance.now() + 2600
    }
    sc.addEventListener('scroll', onScroll, { passive: true })
    sc.addEventListener('wheel', onWheel, { passive: false })

    let raf
    let last = null
    const reduce = prefersReducedMotion()
    function tick(ts) {
      if (last == null) last = ts
      const dt = Math.min((ts - last) / 1000, 0.1)
      last = ts
      if (!reduce && !hoverRef.current && !offscreenRef.current && ts > holdUntilRef.current && setWidthRef.current) {
        posRef.current += SPEED_PX_PER_SEC * dt
        sc.scrollLeft = posRef.current
        lastSetRef.current = sc.scrollLeft
        wrap()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
      sc.removeEventListener('scroll', onScroll)
      sc.removeEventListener('wheel', onWheel)
    }
  }, [])

  function step(dir) {
    const sc = scrollerRef.current
    if (!sc) return
    holdUntilRef.current = performance.now() + 2600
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
          onMouseEnter={() => { hoverRef.current = true }}
          onMouseLeave={() => { hoverRef.current = false }}
        >
          <div className="reviews-track">
            {looped.map((o, i) => (
              <FeaturedCard key={`${o.id}-${i}`} o={o} />
            ))}
          </div>
        </div>

        <button type="button" className="reviews-arrow reviews-arrow--next" aria-label="Next opportunities" onClick={() => step(1)}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>

      <Link to="/opportunities" className="feature-view-all">
        Browse all opportunities
        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </Link>
    </section>
  )
}
