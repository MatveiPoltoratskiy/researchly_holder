import InterviewCta from './InterviewCta'
import { OrgLogo } from './OrgLogo'

// Four decluttered steps, each with one tiny live mock-up of the real screen (HTML: crisp and light).
function InterestsArt() {
  const rows = [
    { id: 'biology', label: 'Biology', on: true },
    { id: 'computer-science', label: 'Computer Science' },
    { id: 'psychology', label: 'Psychology' },
    { id: 'engineering', label: 'Engineering' },
  ]
  return (
    <div className="hwc-art hwc-list" aria-hidden="true">
      {rows.map((r) => (
        <span key={r.id} className={`hwc-pill ${r.on ? 'is-on' : ''}`}>
          <img src={`/assets/fields/${r.id}.png`} alt="" width="22" height="22" />
          {r.label}
          {r.on && <i className="hwc-check" />}
        </span>
      ))}
      <i className="hwc-cursor" />
    </div>
  )
}

function LevelArt() {
  return (
    <div className="hwc-art hwc-level" aria-hidden="true">
      <span className="hwc-select">Undergraduate<svg width="12" height="12" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      <svg className="hwc-cap" viewBox="0 0 20 14" width="104" height="73" shapeRendering="crispEdges">
        <rect x="9" y="1" width="2" height="1" fill="#C4511A" /><rect x="7" y="2" width="6" height="1" fill="#E8702A" />
        <rect x="5" y="3" width="10" height="1" fill="#E8702A" /><rect x="3" y="4" width="14" height="1" fill="#F4A24E" />
        <rect x="1" y="5" width="18" height="1" fill="#F4A24E" /><rect x="3" y="6" width="14" height="1" fill="#E8702A" />
        <rect x="5" y="7" width="10" height="1" fill="#C4511A" />
        <rect x="5" y="8" width="1" height="3" fill="#1E2238" /><rect x="14" y="8" width="1" height="3" fill="#1E2238" />
        <rect x="6" y="8" width="8" height="2" fill="#2B2F4A" /><rect x="7" y="10" width="6" height="1" fill="#2B2F4A" />
        <rect x="18" y="6" width="1" height="5" fill="#F4A24E" /><rect x="17" y="11" width="3" height="2" fill="#E8702A" />
      </svg>
    </div>
  )
}

// real programs from the opportunity data (name, host, official site for the logo)
const REAL = [
  { name: 'Amgen Scholars Program', org: 'Stanford University', url: 'https://stanford.edu' },
  { name: 'EVOLUTIONS Internship', org: 'Yale Peabody Museum', url: 'https://yale.edu' },
  { name: 'High School Summer Internship', org: 'Harvard Medical School', url: 'https://hms.harvard.edu' },
]

function ResultsArt() {
  return (
    <div className="hwc-art hwc-stack" aria-hidden="true">
      {REAL.map((r, i) => (
        <div className={`hwc-mini ${i === 0 ? 'is-top' : ''}`} key={r.org}>
          <span className="hwc-mini-logo"><OrgLogo org={r.org} url={r.url} iconId="icon-grad-cap" /></span>
          <span className="hwc-mini-text"><b>{r.name}</b><small>{r.org}</small></span>
          {i === 0 && <em className="hwc-star" />}
        </div>
      ))}
    </div>
  )
}

function ApplyArt() {
  return (
    <div className="hwc-art hwc-apply" aria-hidden="true">
      <span className="hwc-btn">Apply</span>
      <span className="hwc-save"><svg width="14" height="14" viewBox="0 0 24 24"><path d="M7 4h10v16l-5-4-5 4Z" fill="#E8702A" stroke="#E8702A" strokeWidth="1.5" strokeLinejoin="round" /></svg>Save</span>
      <i className="hwc-cursor hwc-cursor--btn" />
    </div>
  )
}

const STEPS = [
  { n: 1, title: 'Pick interests', desc: 'Choose up to three fields you care about.', Art: InterestsArt },
  { n: 2, title: 'Your grade or year', desc: 'Tell us where you are in school.', Art: LevelArt },
  { n: 3, title: 'See what fits', desc: 'Programs you can apply to, with a map and filters.', Art: ResultsArt },
  { n: 4, title: 'Save and apply', desc: 'Bookmark favorites, track dates, apply at the source.', Art: ApplyArt },
]

export default function HowItWorks() {
  return (
    <section className="hw container" id="how-it-works">
      <div className="hw-head">
        <span className="hw-pill">How it works</span>
        <h2 className="hw-title">Less searching,<br />more <span className="hw-hl">researching.</span></h2>
        <p className="hw-sub">In four easy steps, get matched with research programs that fit you.</p>
      </div>

      <div className="hwc-row">
        {STEPS.map(({ n, title, desc, Art }, i) => (
          <div className="hwc-wrap" key={n}>
            <article className="hwc">
              <span className="hwc-num">{n}</span>
              <h3 className="hwc-title">{title}</h3>
              <p className="hwc-desc">{desc}</p>
              <Art />
            </article>
            {i < STEPS.length - 1 && (
              <svg className="hwc-arrow" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" /></svg>
            )}
          </div>
        ))}
      </div>

      <div className="hwc-cta">
        <span className="th-cta-pixel">
          <InterviewCta className="th-cta-btn">
            <span className="th-cta-label">Start exploring</span>
            <span className="th-cta-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </InterviewCta>
        </span>
      </div>
    </section>
  )
}
