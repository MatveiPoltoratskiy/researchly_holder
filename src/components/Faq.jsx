import { useState } from 'react'
import { Link } from '../lib/router'

// 8-bit version of the Researchly book guy, drawn as 1-unit pixels (crisp at any size)
const PX = [
  // [x, y, w, h, colour]
  [7, 0, 4, 5, '#3F8F5A'], [7, 0, 1, 5, '#58B374'], [5, 4, 8, 1, '#3F8F5A'],
  [3, 3, 12, 11, '#F08A3C'], [3, 3, 12, 1, '#FFC98A'], [13, 4, 2, 10, '#D96A22'], [3, 13, 12, 1, '#D96A22'],
  [14, 3, 1, 1, '#FFE3A8'],
  [6, 7, 1, 2, '#1E2238'], [11, 7, 1, 2, '#1E2238'],
  [4, 9, 2, 1, '#F7A38A'], [12, 9, 2, 1, '#F7A38A'],
  [7, 10, 1, 1, '#1E2238'], [8, 11, 2, 1, '#1E2238'], [10, 10, 1, 1, '#1E2238'],
  [1, 7, 2, 4, '#E07A2F'], [15, 7, 2, 4, '#D96A22'], [1, 10, 2, 1, '#C4511A'], [15, 10, 2, 1, '#C4511A'],
  [5, 14, 2, 3, '#D96A22'], [11, 14, 2, 3, '#C4511A'], [4, 16, 3, 1, '#C4511A'], [11, 16, 3, 1, '#9E3F12'],
]

function PixelGuy() {
  return (
    <svg className="fq-guy" viewBox="0 0 18 17" shapeRendering="crispEdges" aria-hidden="true">
      {PX.map(([x, y, w, h, c], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={c} />
      ))}
    </svg>
  )
}

const FAQS = [
  {
    q: 'How does it work?',
    a: 'Pick up to three interests and tell us your grade or year. Researchly then shows programs you can apply to at your exact level, with a map, filters, and the reason each one is on your list. Save the ones you like and apply on the official site.',
  },
  {
    q: 'What kinds of opportunities will I find?',
    a: 'University research labs, summer research programs, research internships, paid internships, and virtual programs, across science, engineering, health, psychology, and social impact.',
  },
  {
    q: 'Is Researchly free?',
    a: 'Yes. Researchly is free for students.',
  },
  {
    q: 'Does Researchly guarantee I get accepted?',
    a: 'No. Researchly helps you find and prioritize programs that fit, but each organization makes its own admissions and hiring decisions.',
  },
  {
    q: "Can I use it if I don't want to go into medicine?",
    a: 'Yes. You can choose biology, chemistry, physics, neuroscience, computer science, engineering, mathematics, psychology, environmental science, or social impact.',
  },
  {
    q: 'How is it different from Google?',
    a: 'Google gives you thousands of links. Researchly does the searching for you and shows a short list of programs you can actually apply to.',
  },
  {
    q: 'When can I start?',
    a: 'Right now. Pick your interests and grade, and your list is ready in about a minute. Researchly is in early access, so new features keep arriving.',
  },
]

function Row({ n, q, a, open, onToggle }) {
  const id = `fq-panel-${n}`
  return (
    <div className={`fq-row${open ? ' is-open' : ''}`}>
      <button type="button" className="fq-head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="fq-num">{String(n).padStart(2, '0')}</span>
        <span className="fq-q">{q}</span>
        <span className="fq-sign" aria-hidden="true" />
      </button>
      <div className="fq-body" id={id} role="region" aria-hidden={!open}>
        <p>{a}</p>
      </div>
    </div>
  )
}

export default function FAQ() {
  const [open, setOpen] = useState(0)
  return (
    <section className="fq container" id="faq">
      <div className="fq-card">
        <div className="fq-left">
          <h2 className="fq-title">Frequently<br />asked <span>questions</span></h2>
          <div className="fq-guy-wrap"><span className="fq-guy-shadow" /><PixelGuy /></div>
          <div className="fq-ask">
            <h3>Still have a question?</h3>
            <p>We read every message and reply within 48 hours.</p>
            <Link className="fq-btn" to="/contact">
              Contact us
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" /></svg>
            </Link>
          </div>
        </div>
        <div className="fq-list">
          {FAQS.map((f, i) => (
            <Row key={f.q} n={i + 1} q={f.q} a={f.a} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />
          ))}
        </div>
      </div>
    </section>
  )
}
