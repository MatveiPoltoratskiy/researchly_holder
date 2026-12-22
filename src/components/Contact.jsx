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
    <section className="ct">
      <div className="ct-panel">
        <div className="ct-left">
          <h1 className="ct-title">
            Questions?
            <br />
            Let&rsquo;s <em>talk.</em>
          </h1>
          <div className="ct-alt">
            <p>
              or email us
              <br />
              at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </p>
            <a className="ct-round" href={`mailto:${EMAIL}`} aria-label="Send an email">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
            </a>
            <button type="button" className="ct-round" onClick={copyEmail} aria-label={copied ? 'Copied' : 'Copy email address'}>
              {copied ? (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" /></svg>
              )}
            </button>
          </div>
          <p className="ct-pill">
            <span className="ct-pill-dot" aria-hidden="true" />
            <strong>24h</strong>
            <small>usual time<br />to reply</small>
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
              <p className="contact-success-sub">We&rsquo;ll get back to you soon.</p>
            </div>
          </div>
        ) : (
          <div className="ct-card">
            <h2 className="ct-card-title">Leave us a note and we&rsquo;ll write back</h2>
            <form onSubmit={handleSubmit} noValidate>
              <input type="text" name="company" className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />
              <div className="ct-topics" role="group" aria-label="What is this about?">
                {TOPICS.map((t) => (
                  <button key={t.id} type="button" className={`ct-topic${topic === t.id ? ' is-on' : ''}`} aria-pressed={topic === t.id} onClick={() => pickTopic(t)} disabled={isSubmitting}>
                    {t.label}
                  </button>
                ))}
              </div>
              <label className="ct-field">
                <span>Your name*</span>
                <input type="text" autoComplete="name" value={form.name} onChange={updateField('name')} disabled={isSubmitting} required />
              </label>
              <label className="ct-field">
                <span>Email*</span>
                <input type="email" inputMode="email" autoComplete="email" value={form.email} onChange={updateField('email')} disabled={isSubmitting} required />
              </label>
              <label className="ct-field">
                <span>Subject*</span>
                <input type="text" value={form.subject} onChange={updateField('subject')} disabled={isSubmitting} required />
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

      <div className="ct-ticker" aria-hidden="true">
        <div className="ct-ticker-track">
          {[0, 1].map((n) => (
            <span key={n} style={{ display: 'inline-flex' }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i}>Questions &middot; Bugs &middot; Ideas &middot; Say hi &middot;</span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="ct-faces">
        <h2 className="ct-faces-title">Bringing a familiar face <em>through the screen.</em></h2>
        <div className="ct-faces-row">
          <figure className="ct-face">
            <div className="ct-face-frame"><img src="/assets/founder.jpg" alt="Matvei, founder of Researchly" width="800" height="1000" /></div>
            <figcaption>Matvei, Founder</figcaption>
          </figure>
          <figure className="ct-face">
            <div className="ct-face-frame"><img src="/assets/victor.jpg" alt="Victor, head of engineering at Researchly" width="800" height="1000" /></div>
            <figcaption>Victor, Head of Engineering</figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
