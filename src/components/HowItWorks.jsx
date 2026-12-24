import { useState } from 'react'
import { usePauseAnimationsOffscreen } from '../lib/motion'
import InterviewCta from './InterviewCta'
import { useRef } from 'react'

// Each step has an `image` path. The art does not exist yet (see docs/how-it-works-images.md for the
// brief), so a missing file falls back to a labelled placeholder frame; dropping the PNG into
// public/assets/how/ is all it takes to switch a step over.
const STEPS = [
  {
    icon: 'icon-chat',
    title: 'Take the short interview',
    desc: "Five quick questions: what you want to study, your year, where you are, when you're free, and whether it has to pay. Nothing to write.",
    image: '/assets/how/step-1-interview.png',
    imageAlt: 'The Researchly interview: a friendly question card with answer choices',
    ask: 'A question card from the interview with 3-4 tappable answer chips (grade level), the mascot beside it, a 5-dot progress bar on top.',
  },
  {
    icon: 'icon-search',
    title: 'We do the digging',
    desc: 'Instead of forty open tabs, you get a short list of programs, labs and internships that take students at your level, in your field, on your schedule.',
    image: '/assets/how/step-2-match.png',
    imageAlt: 'A long messy list of links narrowing down to a few matched programs',
    ask: 'A pile of links/tabs on the left funnelling through a magnifier into 3 neat highlighted program cards on the right.',
  },
  {
    icon: 'icon-bookmark-filled',
    title: 'Browse, filter and save',
    desc: 'Every match shows its deadline, pay and location on the card, on a list or a map. One tap saves it so you never lose it in a tab.',
    image: '/assets/how/step-3-browse.png',
    imageAlt: 'The opportunities map and list with a saved bookmark',
    ask: 'The opportunities page: a map with pins beside a list of cards, one card with a filled bookmark and a deadline tag.',
  },
  {
    icon: 'icon-badge-check',
    title: 'Apply with a plan',
    desc: 'Work down your roadmap. Dates, links and what each program asks for sit in one place, so nothing slips by because you never heard of it.',
    image: '/assets/how/step-4-apply.png',
    imageAlt: 'A roadmap checklist with dates and links',
    ask: 'A roadmap/checklist with 3 steps, calendar dates, a link icon, and one step ticked off; a small flag at the end.',
    soon: true,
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
        width="1200"
        height="900"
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
        <p className="hw-sub">No forms to write and no forty tabs. Just a few questions and a short list that fits you.</p>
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
                    {s.soon && <em className="hw-soon">Coming soon</em>}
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
