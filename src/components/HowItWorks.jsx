import { useState } from 'react'
import { usePauseAnimationsOffscreen } from '../lib/motion'
import InterviewCta from './InterviewCta'
import { useRef } from 'react'

// Each image is a real screenshot of the product (public/assets/how/). A missing file falls back to a placeholder.
const STEPS = [
  {
    icon: 'icon-chat',
    title: 'Answer a few questions',
    desc: "Pick your field, your grade, where you are and when you can start. It's mostly taps, with no essays to write.",
    image: '/assets/how/step-1-interview.jpg',
    imageAlt: 'The Researchly interview asking what grade you are in',
  },
  {
    icon: 'icon-search',
    title: 'Get your best matches',
    desc: 'Researchly scores programs against your answers and puts the strongest ones first, each with a match percentage.',
    image: '/assets/how/step-2-matches.jpg',
    imageAlt: 'A list of matched programs with match percentages',
  },
  {
    icon: 'icon-bookmark-filled',
    title: 'Filter, map and save',
    desc: 'Browse the full list or the map, filter by cost and level, and bookmark anything that looks good.',
    image: '/assets/how/step-3-browse.jpg',
    imageAlt: 'The opportunities page with filters, a list and a map',
  },
  {
    icon: 'icon-badge-check',
    title: 'Keep track of it all',
    desc: "Saved programs collect in My Opportunities, where you can mark what you've applied to and watch your deadlines.",
    image: '/assets/how/step-4-track.jpg',
    imageAlt: 'My Opportunities with Saved, Applied and Deadlines tabs',
  },
]

const AUTO_MS = 6500

function StepImage({ step, index }) {
  const [failed, setFailed] = useState(false)
  if (!failed) {
    return (
      <img
        key={step.image}
        className="hw-img"
        src={step.image}
        alt={step.imageAlt}
        width="1800"
        height="1350"
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <div className="hw-placeholder" role="img" aria-label={`Image coming soon: ${step.imageAlt}`}>
      <span className="hw-ph-num">0{index + 1}</span>
      <span className="hw-ph-tag">IMAGE COMING SOON</span>
      <span className="hw-ph-file">{step.image.split('/').pop()}</span>
    </div>
  )
}

function HowCta() {
  return (
    <div className="hw-cta">
      <p>Ready to find your path?</p>
      <span className="th-cta-pixel">
        <InterviewCta className="th-cta-btn">
          <span className="th-cta-label">Find my free opportunities</span>
          <span className="th-cta-arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </span>
        </InterviewCta>
      </span>
    </div>
  )
}

export default function HowItWorks() {
  const sectionRef = useRef(null)
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState(false)
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  usePauseAnimationsOffscreen(sectionRef)

  const step = STEPS[active]

  return (
    <section className="hw container" id="how-it-works" ref={sectionRef}>
      <div className="hw-head">
        <p className="hw-kicker">Simple steps</p>
        <h2 className="hw-title">How it works</h2>
        <p className="hw-sub">Answer a few questions and get a short list that fits you. No forms, no forty open tabs.</p>
      </div>

      <div className="hw-grid">
        <div className="hw-visual">
          <div className="hw-frame" key={active}>
            <StepImage step={step} index={active} />
          </div>
        </div>

        <div className="hw-tabs" role="tablist" aria-label="How Researchly works" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
          {STEPS.map((s, i) => {
            const on = i === active
            return (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={on}
                className={`hw-tab${on ? ' is-on' : ''}`}
                onClick={() => setActive(i)}
              >
                <span className="hw-bar" aria-hidden="true">
                  {on && !reduce && (
                    <i
                      className="hw-bar-fill"
                      key={`${active}-${hover}`}
                      style={{ animationDuration: `${AUTO_MS}ms`, animationPlayState: hover ? 'paused' : 'running' }}
                      onAnimationEnd={() => setActive((n) => (n + 1) % STEPS.length)}
                    />
                  )}
                  {on && reduce && <i className="hw-bar-fill is-static" />}
                </span>
                <span className="hw-ico" aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24"><use href={`#${s.icon}`} /></svg>
                </span>
                <span className="hw-copy">
                  <span className="hw-step-title">
                    {s.title}
                    
                  </span>
                  <span className="hw-step-desc">{s.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <HowCta />
    </section>
  )
}
