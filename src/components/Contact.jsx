import { useEffect, useRef, useState } from 'react'
import { submitContact } from '../lib/formSubmit'
import { burstConfetti } from '../lib/confetti'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const initialForm = { name: '', email: '', subject: '', message: '' }

// quick-pick chips above the form: tapping one fills the subject so a visitor can skip the
// "what's this about?" blank-field problem
const TOPICS = [
  { id: 'question', label: 'A question', subject: 'A question' },
  { id: 'bug', label: 'Something broke', subject: 'Something broke' },
  { id: 'idea', label: 'An idea', subject: 'An idea' },
  { id: 'hi', label: 'Just saying hi', subject: 'Just saying hi' },
]
const EMAIL = 'researchlybiz@gmail.com'

// Flowing orange background for the contact page: soft translucent swooshes down both edges,
// a handful of faint handwritten-style formulas and a few dots. Kept deliberately sparse and
// low-opacity so it frames the form instead of competing with it.
function ContactWaves() {
  return (
    <div className="contact-waves" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="cw-l" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#EE8A3F" stopOpacity=".4" />
            <stop offset="1" stopColor="#F6B676" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="cw-r" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#EE8A3F" stopOpacity=".4" />
            <stop offset="1" stopColor="#F6B676" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0,0 L330,0 C480,150 330,330 400,520 C450,660 380,800 430,900 L0,900Z" fill="url(#cw-l)" />
        <path d="M0,0 L180,0 C300,170 190,330 250,520 C290,660 230,800 270,900 L0,900Z" fill="url(#cw-l)" />
        <path d="M1600,0 L1270,0 C1120,150 1270,330 1200,520 C1150,660 1220,800 1170,900 L1600,900Z" fill="url(#cw-r)" />
        <path d="M1600,0 L1420,0 C1300,170 1410,330 1350,520 C1310,660 1370,800 1330,900 L1600,900Z" fill="url(#cw-r)" />
        <g fill="#B5541C" opacity=".3" fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontSize="26">
          <text x="70" y="520" transform="rotate(-5 70 520)">pV = nRT</text>
          <text x="1380" y="230" transform="rotate(4 1380 230)">F = ma</text>
        </g>
      </svg>
    </div>
  )
}

// photo is optional: without one the frame shows the first initial until a portrait is added
function Founder({ name, role, photo, small = false }) {
  return (
    <aside className={`founder${small ? ' founder--small' : ''}`} aria-label={role}>
      <div className="founder-frame">
        {photo ? (
          <img className="founder-photo" src={photo} alt={`${name}, ${role} of Researchly`} width="800" height="1000" />
        ) : (
          <span className="founder-photo founder-photo--initial" aria-hidden="true">{name[0]}</span>
        )}
      </div>
      <p className="founder-name">{name}</p>
      <p className="founder-role">{role}</p>
    </aside>
  )
}

export default function Contact() {
  const [form, setForm] = useState(initialForm)
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const [errorMsg, setErrorMsg] = useState('')
  const [hp, setHp] = useState('') // honeypot — see .hp-field in index.css for the full explanation
  const badgeRef = useRef(null)
  const [topic, setTopic] = useState(null)
  const [copied, setCopied] = useState(false)

  function pickTopic(t) {
    const next = topic === t.id ? null : t.id
    setTopic(next)
    setForm((prev) => {
      const wasPreset = TOPICS.some((x) => x.subject === prev.subject)
      if (next) return { ...prev, subject: t.subject }
      return wasPreset ? { ...prev, subject: '' } : prev
    })
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.location.href = `mailto:${EMAIL}`
    }
  }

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
    const subject = form.subject.trim()
    const message = form.message.trim()

    if (!name || !subject || !message) {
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
    <section className="contact-section container">
      <ContactWaves />
      <div className="contact-layout">
      <div className="contact-main">
      <div className="contact-head">
        <p className="contact-status"><span className="contact-status-dot" aria-hidden="true" />We reply within a day</p>
        <h1>Questions? <span className="squiggle-underline">We're here.</span></h1>
        <p className="sub contact-sub">Send us a chat, suggestions, bugs, or anything on your mind!</p>
      </div>

      {status === 'success' ? (
        <div className="contact-card contact-card-success" role="status" aria-live="polite">
          <div className="contact-success">
            <div className="contact-success-badge-wrap" ref={badgeRef}>
              <svg className="contact-success-badge" viewBox="0 0 80 80" aria-hidden="true">
                <circle className="contact-success-ring" cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="5" />
                <path className="contact-success-check" d="M24 41l11 11 21-23" fill="none" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="contact-spark contact-spark-1" aria-hidden="true" />
              <span className="contact-spark contact-spark-2" aria-hidden="true" />
              <span className="contact-spark contact-spark-3" aria-hidden="true" />
              <span className="contact-spark contact-spark-4" aria-hidden="true" />
              <span className="contact-spark contact-spark-5" aria-hidden="true" />
              <span className="contact-spark contact-spark-6" aria-hidden="true" />
            </div>
            <h2 className="contact-success-title">Message sent!</h2>
            <p className="contact-success-sub">We'll get back to you soon.</p>
          </div>
        </div>
      ) : (
      <div className="contact-card">
        <form className="contact-form" onSubmit={handleSubmit} noValidate>
          <input
            type="text"
            name="company"
            className="hp-field"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
          />
          <div className="contact-topics" role="group" aria-label="What is this about?">
            <span className="contact-topics-label">This is about</span>
            {TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`contact-topic${topic === t.id ? ' is-on' : ''}`}
                aria-pressed={topic === t.id}
                onClick={() => pickTopic(t)}
                disabled={isSubmitting}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="contact-grid">
            <div className="contact-field">
              <label htmlFor="contact-name">Name</label>
              <input
                id="contact-name"
                className="contact-input"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={form.name}
                onChange={updateField('name')}
                disabled={isSubmitting}
                required
              />
            </div>
            <div className="contact-field">
              <label htmlFor="contact-email">Email</label>
              <input
                id="contact-email"
                className="contact-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@email.com"
                value={form.email}
                onChange={updateField('email')}
                disabled={isSubmitting}
                required
              />
            </div>
          </div>

          <div className="contact-field">
            <label htmlFor="contact-subject">Subject</label>
            <input
              id="contact-subject"
              className="contact-input"
              type="text"
              placeholder="What's this about?"
              value={form.subject}
              onChange={updateField('subject')}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="contact-field">
            <label htmlFor="contact-message">Your question</label>
            <textarea
              id="contact-message"
              className="contact-input contact-textarea"
              placeholder="Ask us anything or share your thoughts…"
              rows={5}
              value={form.message}
              onChange={updateField('message')}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="contact-foot">
            <button className="waitlist-submit contact-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Sending…' : 'Send message'}
            </button>
            {status === 'error' && (
              <p className="waitlist-status is-error" role="alert" aria-live="polite">
                {errorMsg}
              </p>
            )}
          </div>
        </form>
        <p className="contact-alt-email">
          Rather email?
          <button type="button" className="contact-copy" onClick={copyEmail}>
            {copied ? 'Copied!' : EMAIL}
          </button>
        </p>
      </div>
      )}
      </div>

      <div className="founders">
        <p className="founders-note">real people read every message</p>
        <Founder name="Matvei" role="Founder" photo="/assets/founder.jpg" />
        <Founder name="Victor" role="Head of engineering" photo="/assets/victor.jpg" small />
      </div>
      </div>
    </section>
  )
}
