import InterviewCta from './InterviewCta'

// Three product screens, shown in pixel phones (real captures of the live interview and explorer).
const PHONES = [
  {
    n: 1,
    title: 'Pick your interests',
    desc: 'Up to three. Your first pick counts the most.',
    image: '/assets/how/phone-1.jpg',
    alt: 'The interests step with Biology and Chemistry selected',
  },
  {
    n: 2,
    title: 'Tell us your grade',
    desc: 'We only show what you can apply to.',
    image: '/assets/how/phone-2.jpg',
    alt: 'The academic level step with Grade 10 selected',
  },
  {
    n: 3,
    title: 'Browse and save',
    desc: 'Filter, see the map, bookmark the good ones.',
    image: '/assets/how/phone-3.jpg',
    alt: 'The results list with filter chips and a You qualify badge',
  },
]

function Phone({ p }) {
  return (
    <figure className={`hwp hwp--${p.n}`}>
      <div className="hwp-clip">
      <div className="th-phone hwp-phone">
        <div className="th-phone-notch" />
        <div className="th-phone-screen hwp-screen">
          <img src={p.image} alt={p.alt} width="1170" height="2280" loading="lazy" decoding="async" />
        </div>
      </div>
      </div>
      <figcaption className="hwp-cap">
        <span className="hwp-num">{p.n}</span>
        <span className="hwp-title">{p.title}</span>
        <span className="hwp-desc">{p.desc}</span>
      </figcaption>
    </figure>
  )
}

export default function HowItWorks() {
  return (
    <section className="hw container" id="how-it-works">
      <div className="hw-head">
        <h2 className="hw-title">Less searching,<br />more <span className="hw-hl">researching.</span></h2>
        <p className="hw-sub">Answer two questions and get a short list that fits you.</p>
        <span className="th-cta-pixel">
          <InterviewCta className="th-cta-btn">
            <span className="th-cta-label">Find my free opportunities</span>
            <span className="th-cta-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </InterviewCta>
        </span>
      </div>

      <div className="hwp-stage">
        <span className="hwp-glow" aria-hidden="true" />
        <div className="hwp-row">
          {PHONES.map((p) => (
            <Phone key={p.n} p={p} />
          ))}
        </div>
      </div>
    </section>
  )
}
