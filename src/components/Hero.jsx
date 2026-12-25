import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion, usePauseAnimationsOffscreen } from '../lib/motion'
import SymbolField from './SymbolField'
import InterviewCta from './InterviewCta'

// the "before" side of the promise — cycled in place of "curious" so the headline
// still reads naturally no matter which one is showing when a visitor lands
const FLICKER_WORDS = ['curious', 'ready', 'driven', 'lost', 'scared', 'stressed']
// one extra copy of the first word tacked on the end — scrolling onto that duplicate
// and then snapping the track back to real index 0 (same word, so the snap is invisible)
// is what makes the vertical scroll read as an endless loop instead of visibly resetting
const LOOP_WORDS = [...FLICKER_WORDS, FLICKER_WORDS[0]]

function FlickerWord() {
  const [step, setStep] = useState(0)
  const [animated, setAnimated] = useState(true)
  const [width, setWidth] = useState(null)
  const emRefs = useRef([])

  useEffect(() => {
    if (prefersReducedMotion()) return
    const STEADY_DELAY = 2200 // where it settles once it slows down
    let delay = 260 // rapid on page load
    let timer

    function tick() {
      setStep((s) => s + 1)
      delay = Math.min(STEADY_DELAY, delay * 1.4 + 90) // ramps down from rapid to a steady pace
      timer = setTimeout(tick, delay)
    }

    timer = setTimeout(tick, delay)
    return () => clearTimeout(timer)
  }, [])

  // width tracks whichever word is CURRENTLY showing, not the widest word in the set —
  // a flex column with every word stacked (for the vertical scroll transition) naturally
  // sizes itself to its widest child, so without this the shortest word would sit inside
  // a box wide enough for the longest one, reading as an awkward gap after "Come"
  useEffect(() => {
    const el = emRefs.current[step]
    // +6px buffer: italic text's rightmost ink (especially with the text-stroke this font
    // gets) can paint slightly past its own layout box — without this, whichever word
    // happens to be widest gets its last letter shaved off by .th-word's overflow:hidden.
    if (!el) return
    const measure = () => setWidth(el.getBoundingClientRect().width + 6)
    measure()
    // the headline face can finish loading after first paint and change the word's width: follow it
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [step])

  useEffect(() => {
    if (step !== LOOP_WORDS.length - 1) return
    // scrolled onto the duplicate — once that slide finishes, snap back to the real
    // first word with no transition, then re-enable it on the next frame
    const t = setTimeout(() => {
      setAnimated(false)
      setStep(0)
      requestAnimationFrame(() => requestAnimationFrame(() => setAnimated(true)))
    }, 520)
    return () => clearTimeout(t)
  }, [step])

  return (
    <span className="th-word" style={width ? { width } : undefined}>
      <span
        className="th-word-viewport"
        style={{ transform: `translateY(-${step * 1.5}em)`, transition: animated ? undefined : 'none' }}
      >
        {LOOP_WORDS.map((word, i) => (
          <em key={i} ref={(el) => { emRefs.current[i] = el }}>{word}</em>
        ))}
      </span>
      .
    </span>
  )
}

export default function Hero() {
  const heroRef = useRef(null)

  usePauseAnimationsOffscreen(heroRef)

  useEffect(() => {
    if (prefersReducedMotion()) return
    const cards = heroRef.current?.querySelectorAll('[data-tilt]') || []
    const handlers = []
    cards.forEach((card) => {
      function onMove(e) {
        const rect = card.getBoundingClientRect()
        const px = (e.clientX - rect.left) / rect.width
        const py = (e.clientY - rect.top) / rect.height
        const rotY = (px - 0.5) * 10
        const rotX = (0.5 - py) * 10
        card.classList.add('is-tilting')
        card.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(1.02)`
      }
      function onLeave() {
        card.classList.remove('is-tilting')
        card.style.transform = ''
      }
      card.addEventListener('mousemove', onMove)
      card.addEventListener('mouseleave', onLeave)
      handlers.push([card, onMove, onLeave])
    })
    return () => {
      handlers.forEach(([card, onMove, onLeave]) => {
        card.removeEventListener('mousemove', onMove)
        card.removeEventListener('mouseleave', onLeave)
      })
    }
  }, [])

  return (
    <div className="hero th-hero" ref={heroRef}>
      {/* ambient background texture, same treatment as the how-it-works/contact
          sections — faded out behind the headline/phones via a radial mask so it only
          reads near the edges instead of competing with the actual content */}
      <div className="hero-ambient-symbol-field" aria-hidden="true">
        <SymbolField
          rows={5}
          cols={10}
          opacityRange={[0.11, 0.18]}
          fontSizeRange={[12, 20]}
          colors={['var(--symbol-tan)', 'var(--cover-dark)']}
        />
      </div>
      <div className="th-frame">
        <div className="th-flank th-flank--left">
          <div className="th-card-shell" style={{ '--rot': '-5deg', '--stagger': '102px' }}>
            {/* same coded pixel phone as the right-hand one, so the pair matches; the map screen is the
                mockup's screen flattened out of the tilted photo */}
            <div className="th-float">
              <div className="th-phone th-phone--map" data-tilt>
              <div className="th-phone-notch" />
              <div className="th-phone-camera" />
              <div className="th-phone-screen">
                <div className="th-phone-status">
                  <span>9:41</span>
                  <span className="th-phone-battery" />
                </div>
                <img className="th-map-screen" src="/assets/hero-map-screen.webp" alt="" width="900" height="1741" decoding="async" />
              </div>
            </div>
            </div>
          </div>
        </div>

        <div className="th-center">
          <h1>
            Come <FlickerWord />
            <br />
            Leave with a <span className="th-hl">research path.</span>
          </h1>
          <p className="th-sub">Research opportunities that fit you, always free for students.</p>
          <div className="th-cta-wrap">
            <span className="th-cta-pixel">
              <InterviewCta className="th-cta-btn">
                <span className="th-cta-label">Find my free opportunities</span>
                <span className="th-cta-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </span>
              </InterviewCta>
            </span>
            <p className="th-cta-hint">Used by <strong>3,000+</strong> students</p>
          </div>
        </div>

        <div className="th-flank th-flank--right">
          <div className="th-card-shell" style={{ '--rot': '8deg', '--stagger': '102px' }}>
            <div className="th-float">
              <div className="th-phone" data-tilt>
              <div className="th-mascot" aria-hidden="true">
                <img src="/assets/mascot-logo.png" alt="" />
              </div>
              <div className="th-phone-notch" />
              <div className="th-phone-camera" />
              <div className="th-phone-btn th-phone-btn--mute" />
              <div className="th-phone-btn th-phone-btn--vol-up" />
              <div className="th-phone-btn th-phone-btn--vol-down" />
              <div className="th-phone-btn th-phone-btn--power" />
              <div className="th-phone-screen">
                <div className="th-phone-status">
                  <span>9:41</span>
                  <span className="th-phone-battery" />
                </div>
                <div className="th-chrome">
                  <div className="th-chrome-dots"><span /><span /><span /></div>
                  <span className="th-chrome-meta">Matched for you</span>
                </div>

                <div className="th-opp">
                  <div className="th-opp-head">
                    <span className="th-crest" style={{ color: 'var(--cover)' }}>
                      <svg viewBox="0 0 24 24"><use href="#crest-shield" /></svg>
                      <span>A</span>
                    </span>
                    <div className="th-opp-heading">
                      <p className="th-opp-title">Amgen Scholars Program</p>
                      <p className="th-opp-org">University of Toronto</p>
                    </div>
                    <span className="th-opp-save">
                      <svg width="14" height="14" viewBox="0 0 24 24"><use href="#icon-bookmark" /></svg>
                    </span>
                  </div>
                  <div className="th-opp-detail-row">
                    <span className="th-opp-detail"><svg viewBox="0 0 24 24"><use href="#icon-dollar" /></svg>Paid</span>
                    <span className="th-opp-detail"><svg viewBox="0 0 24 24"><use href="#icon-pin" /></svg>Toronto, ON</span>
                  </div>
                  <div className="th-opp-tags">
                    <span className="th-opp-tag">Pre-Med</span>
                    <span className="th-opp-tag th-tag-green">High Match</span>
                  </div>
                </div>

                <div className="th-opp">
                  <div className="th-opp-head">
                    <span className="th-crest" style={{ color: 'var(--pine)' }}>
                      <svg viewBox="0 0 24 24"><use href="#crest-shield" /></svg>
                      <span>M</span>
                    </span>
                    <div className="th-opp-heading">
                      <p className="th-opp-title">Research Science Institute</p>
                      <p className="th-opp-org">MIT / CEE</p>
                    </div>
                    <span className="th-opp-save">
                      <svg width="14" height="14" viewBox="0 0 24 24"><use href="#icon-bookmark" /></svg>
                    </span>
                  </div>
                  <div className="th-opp-detail-row">
                    <span className="th-opp-detail"><svg viewBox="0 0 24 24"><use href="#icon-dollar" /></svg>Free</span>
                    <span className="th-opp-detail"><svg viewBox="0 0 24 24"><use href="#icon-pin" /></svg>Cambridge, MA</span>
                  </div>
                  <div className="th-opp-tags">
                    <span className="th-opp-tag">High School</span>
                    <span className="th-opp-tag th-tag-green">High Match</span>
                  </div>
                </div>

                <div className="th-opp">
                  <div className="th-opp-head">
                    <span className="th-crest" style={{ color: 'var(--navy)' }}>
                      <svg viewBox="0 0 24 24"><use href="#crest-shield" /></svg>
                      <span>S</span>
                    </span>
                    <div className="th-opp-heading">
                      <p className="th-opp-title">Simons Summer Research</p>
                      <p className="th-opp-org">Stony Brook University</p>
                    </div>
                    <span className="th-opp-save">
                      <svg width="14" height="14" viewBox="0 0 24 24"><use href="#icon-bookmark" /></svg>
                    </span>
                  </div>
                  <div className="th-opp-detail-row">
                    <span className="th-opp-detail"><svg viewBox="0 0 24 24"><use href="#icon-dollar" /></svg>Paid</span>
                    <span className="th-opp-detail"><svg viewBox="0 0 24 24"><use href="#icon-pin" /></svg>Stony Brook, NY</span>
                  </div>
                  <div className="th-opp-tags">
                    <span className="th-opp-tag">High School</span>
                    <span className="th-opp-tag">Good Match</span>
                  </div>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* solid-color ground band sitting IN FRONT of the phones (higher z-index) — this is
          what gives them a hard, flat cutoff at the bottom instead of a rounded case edge,
          as if they're planted in the plaza rather than floating in front of it */}
      <div className="th-ground-cutoff" aria-hidden="true" />

      <div className="landscape-wrap">
        <img className="scene-img scene-img--pixel" src="/assets/hero-scene-pixel.webp" alt="" aria-hidden="true" />
      </div>
    </div>
  )
}
