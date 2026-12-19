import { useEffect, useRef, useState } from 'react'
import { submitContact } from '../lib/formSubmit'
import { burstConfetti } from '../lib/confetti'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const initialForm = { name: '', email: '', subject: '', message: '' }

// Flowing orange background for the contact page: soft translucent swooshes down both edges,
// a handful of faint handwritten-style formulas and a few dots. Kept deliberately sparse and
// low-opacity so it frames the form instead of competing with it.
function ContactWaves() {
  return (
    <div className="contact-waves" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="cw-soft" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="20" />
          </filter>
          <filter id="cw-soft-dots" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <linearGradient id="cw-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F9B36E" />
            <stop offset="1" stopColor="#E8702A" />
          </linearGradient>
          <linearGradient id="cw-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F7A55B" />
            <stop offset="1" stopColor="#F2C48F" />
          </linearGradient>
        </defs>
        <g opacity=".6" filter="url(#cw-soft)">
          <path d="M0,0 L170,0 C400,70 520,270 400,450 C300,600 420,760 340,900 L0,900Z" fill="#F8C690" opacity=".5" />
          <path d="M0,0 C260,40 330,220 250,380 C170,540 300,700 190,900 L0,900Z" fill="url(#cw-a)" opacity=".75" />
          <path d="M0,0 C140,60 180,200 120,330 C70,450 140,620 70,900 L0,900Z" fill="#E8702A" opacity=".35" />
          <path d="M1600,0 L1380,0 C1180,80 1110,260 1230,420 C1330,560 1190,720 1270,900 L1600,900Z" fill="#F8C690" opacity=".5" />
          <path d="M1600,0 C1340,60 1280,240 1380,400 C1480,560 1330,700 1430,900 L1600,900Z" fill="url(#cw-b)" opacity=".8" />
          <path d="M1600,0 C1470,90 1440,230 1500,360 C1550,470 1480,640 1530,900 L1600,900Z" fill="#E8702A" opacity=".35" />
          <path d="M-100,960 C300,780 760,900 1150,820 S1500,860 1700,800 L1700,1000 L-100,1000Z" fill="#F4A25C" opacity=".55" />
        </g>
        <g fill="#E8702A" opacity=".45" filter="url(#cw-soft-dots)">
          <circle cx="62" cy="230" r="13" />
          <circle cx="118" cy="690" r="14" />
          <circle cx="1530" cy="120" r="14" />
          <circle cx="1472" cy="300" r="8" />
          <circle cx="1488" cy="660" r="12" />
        </g>
        <g fill="#B5541C" opacity=".3" fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontSize="30">
          <text x="10" y="112" transform="rotate(-5 10 112)">ΔG = ΔH − TΔS</text>
          <text x="40" y="470" transform="rotate(-6 40 470)">pV = nRT</text>
          <text x="1400" y="190" transform="rotate(5 1400 190)">∇²φ = 0</text>
          <text x="1470" y="470" transform="rotate(-4 1470 470)">F = ma</text>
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
        <p className="kicker">Get in touch</p>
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
        <p className="contact-alt-email">*or contact: <a href="mailto:researchlybiz@gmail.com">researchlybiz@gmail.com</a></p>
      </div>
      )}
      </div>

      <div className="founders">
        <Founder name="Matvei" role="Founder" photo="/assets/founder.jpg" />
        <Founder name="Victor" role="Head of engineering" photo="/assets/victor.jpg" small />
      </div>
      </div>
    </section>
  )
}
