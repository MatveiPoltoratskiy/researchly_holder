import { useEffect, useRef, useState } from 'react'
import { submitContact } from '../lib/formSubmit'
import { burstConfetti } from '../lib/confetti'
import { usePauseAnimationsOffscreen } from '../lib/motion'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMAIL = 'researchlybiz@gmail.com'

const initialForm = { name: '', email: '', message: '' }

const DEFAULT_SUBJECT = 'General message'

// the scrolling strip: lighthearted, a little relatable, still lab-adjacent. Reshuffled every
// time the strip loops around, so a visitor who lingers never sees the same order twice.
const LINES = [
  "What's on your mind?",
  "What's for dinner? (Asking for science.)",
  'Found a bug? Show us, we will squash it',
  'Hypothesis: you have a great idea',
  'Null hypothesis: nobody replies. Prove it wrong',
  'Coffee first, then your question',
  'Yes, a real human reads this',
  'No silly questions, only unrun experiments',
  'Tell us your wildest research idea',
  'Sample size: you plus us',
  'Lab notebook says: say hi',
  'Stuck on where to start? Same.',
]
function shuffle(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// "Leave us [a question | a bug | ...]": width follows whichever word is showing, so the rest
// of the sentence slides in with it instead of leaving a gap
const ROT_WORDS = ['a question', 'a bug', 'an idea', 'a hello']
const ROT_LOOP = [...ROT_WORDS, ROT_WORDS[0]]
function RotWord() {
  const [step, setStep] = useState(0)
  const [animated, setAnimated] = useState(true)
  const [width, setWidth] = useState(null)
  const refs = useRef([])

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setStep((n) => n + 1), 2600)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const measure = () => {
      const el = refs.current[step]
      // offsetWidth, not getBoundingClientRect: this page sits inside the .compact-page `zoom`
      // wrapper, and the rect comes back in zoomed pixels (12% too small for a CSS width).
      // +7px because bold glyphs can paint a hair past their layout box.
      if (el) setWidth(el.offsetWidth + 7)
    }
    measure()
    // the bold face can finish loading after first paint and change the word's width: follow it
    const el = refs.current[step]
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [step])
  useEffect(() => {
    if (step !== ROT_LOOP.length - 1) return
    // landed on the duplicate of the first word: once the slide ends, snap back with no transition
    const t = setTimeout(() => {
      setAnimated(false)
      setStep(0)
      requestAnimationFrame(() => requestAnimationFrame(() => setAnimated(true)))
    }, 520)
    return () => clearTimeout(t)
  }, [step])

  return (
    <span className="ct-rot" style={width ? { width } : undefined} aria-hidden="true">
      <span className="ct-rot-track" style={{ transform: `translateY(-${step * 1.2}em)`, transition: animated ? undefined : 'none' }}>
        {ROT_LOOP.map((w, i) => (
          <span key={i} ref={(el) => { refs.current[i] = el }}>{w}</span>
        ))}
      </span>
    </span>
  )
}

function Ticker() {
  const ref = useRef(null)
  const [lines, setLines] = useState(() => shuffle(LINES))
  usePauseAnimationsOffscreen(ref)
  // both halves of the track render the same list, so swapping the order at the loop point
  // (when the transform wraps back to 0) is invisible
  const group = (key) => (
    <span className="ct-ticker-group" key={key}>
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </span>
  )
  return (
    <div className="ct-ticker" ref={ref} aria-hidden="true">
      <div className="ct-ticker-track" onAnimationIteration={() => setLines(shuffle(LINES))}>
        {group('a')}
        {group('b')}
      </div>
    </div>
  )
}

// team cards: a missing photo renders the blank-face placeholder
const PEOPLE = [
  { name: 'Matvei', role: 'Founder', photo: '/assets/founder.jpg' },
  { name: 'Victor', role: 'Head of Engineering', photo: '/assets/victor.jpg' },
  { name: 'Georgine', role: 'Joining soon' },
  { name: 'Mark', role: 'Joining soon' },
]

// faint chemistry/physics symbols drifting in the background: fixed positions, CSS-only
// transform animation (no timers), paused while scrolled out of view so it stays cheap
const FLOATERS = [
  ['H₂O', 6, 14, 0], ['ΔG', 17, 78, 2], ['π', 28, 26, 4], ['CO₂', 40, 88, 1], ['E = mc²', 52, 8, 3],
  ['pV = nRT', 63, 70, 5], ['DNA', 74, 20, 2], ['λ', 84, 52, 0], ['NaCl', 92, 84, 4], ['∇²φ', 10, 46, 3],
  ['F = ma', 34, 56, 1], ['Ω', 58, 38, 5], ['ATP', 80, 8, 2], ['CH₄', 46, 64, 4], ['Σ', 22, 6, 1], ['mRNA', 68, 92, 3],
]
// zone keeps the symbols in the margins so none ever sits on top of the headline/form/cards
const IN_PANEL = ([, top, left]) => left > 52 || top < 13 || top > 84
const IN_FACES = ([, top, left]) => left < 13 || left > 85 || top > 88
function Floaters({ strong = false }) {
  const ref = useRef(null)
  usePauseAnimationsOffscreen(ref)
  return (
    <div className={`ct-floaters${strong ? ' is-strong' : ''}`} ref={ref} aria-hidden="true">
      {FLOATERS.filter(strong ? IN_FACES : IN_PANEL).map(([t, top, left, delay], i) => (
        <span key={i} style={{ top: `${top}%`, left: `${left}%`, animationDelay: `-${delay * 1.7}s`, animationDuration: `${8 + (i % 5)}s` }}>{t}</span>
      ))}
    </div>
  )
}

export default function Contact() {
  const [form, setForm] = useState(initialForm)
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const [errorMsg, setErrorMsg] = useState('')
  const [hp, setHp] = useState('') // honeypot — see .hp-field in index.css for the full explanation
  const badgeRef = useRef(null)

  useEffect(() => {
    if (status === 'success' && badgeRef.current) {
      burstConfetti(badgeRef.current, 34)
    }
  }, [status])

  function updateField(field) {
    return (e) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
      if (status === 'error') { setStatus('idle'); setErrorMsg('') }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (status === 'submitting') return

    const name = form.name.trim()
    const email = form.email.trim()
    const subject = DEFAULT_SUBJECT
    const message = form.message.trim()

    if (!name || !message) {
      setStatus('error')
      setErrorMsg('Please fill out every field.')
      return
    }
    if (!EMAIL_RE.test(email)) {
      setStatus('error')
      setErrorMsg('Enter a valid email address.')
      return
    }

    if (hp.trim()) {
      setStatus('success')
      setForm(initialForm)
      return
    }

    setStatus('submitting')
    setErrorMsg('')

    const { ok, data } = await submitContact({ name, email, subject, message, hp })

    if (ok && data.ok) {
      setStatus('success')
      setForm(initialForm)
      return
    }

    setStatus('error')
    setErrorMsg(data.error || 'Something went wrong. Please try again.')
  }

  const isSubmitting = status === 'submitting'

  return (
    <section className="ct">
      <div className="ct-panel">
        <Floaters />
        <div className="ct-left">
          <h1 className="ct-title">
            Questions?
            <br />
            <span className="ct-underline">
              Let's <em>talk.</em>
            </span>
          </h1>
          <div className="ct-alt">
            <p>
              or email us
              <br />
              at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </p>
            <a className="ct-mailbtn" href={`mailto:${EMAIL}`}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
              Email us
            </a>
          </div>
          <p className="ct-pill">
            <span className="ct-pill-dot" aria-hidden="true" />
            <strong>48h</strong>
            <small>usual time to reply,<br />every one written by a human</small>
          </p>
        </div>

        {status === 'success' ? (
          <div className="ct-card ct-success" role="status" aria-live="polite">
            <div className="contact-success">
              <div className="contact-success-badge-wrap" ref={badgeRef}>
                <svg className="contact-success-badge" viewBox="0 0 80 80" aria-hidden="true">
                  <circle className="contact-success-ring" cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="5" />
                  <path className="contact-success-check" d="M24 41l11 11 21-23" fill="none" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h2 className="contact-success-title">Message sent!</h2>
              <p className="contact-success-sub">A real person will write back within 48 hours.</p>
            </div>
          </div>
        ) : (
          <div className="ct-card">
            <h2 className="ct-card-title">
              Leave us{' '}
              <RotWord />
              <span className="sr-only">a note</span>{' '}
              and we&rsquo;ll write back
            </h2>
            <form onSubmit={handleSubmit} noValidate>
              <input type="text" name="company" className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />
              <label className="ct-field">
                <span>Your name*</span>
                <input type="text" autoComplete="name" value={form.name} onChange={updateField('name')} disabled={isSubmitting} required />
              </label>
              <label className="ct-field">
                <span>Email*</span>
                <input type="email" inputMode="email" autoComplete="email" value={form.email} onChange={updateField('email')} disabled={isSubmitting} required />
              </label>
              <label className="ct-field">
                <span>Your question*</span>
                <textarea rows={3} value={form.message} onChange={updateField('message')} disabled={isSubmitting} required />
              </label>
              <button className="ct-submit" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Sending…' : 'Send message'}
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
              {status === 'error' && (
                <p className="ct-error" role="alert" aria-live="polite">{errorMsg}</p>
              )}
            </form>
          </div>
        )}
      </div>

      <Ticker />

      <div className="ct-faces">
        <Floaters strong />
        <p className="ct-kicker">/ Hi, we're Researchly</p>
        <h2 className="ct-faces-title">
          Meet the people
          <br />
          <em>behind the screen.</em>
        </h2>
        <div className="ct-faces-row">
          {PEOPLE.map((p, i) => (
            <figure className={`ct-face${p.photo ? '' : ' ct-face--blank'}`} key={p.name} style={{ '--r': `${i % 2 ? 2.2 : -2.2}deg`, '--d': `-${(i * 1.7).toFixed(1)}s` }}>
              {p.photo ? (
                <img src={p.photo} alt={`${p.name}, ${p.role} of Researchly`} width="800" height="1000" />
              ) : (
                <svg viewBox="0 0 100 125" aria-hidden="true" className="ct-blank">
                  <circle cx="50" cy="46" r="21" />
                  <path d="M10 125c0-30 18-46 40-46s40 16 40 46z" />
                </svg>
              )}
              <figcaption>
                <strong>{p.name}</strong>
                <span>{p.role}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
