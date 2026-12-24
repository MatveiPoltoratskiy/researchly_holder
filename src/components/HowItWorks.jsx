import InterviewCta from './InterviewCta'

// Three steps, each with a tiny live mock-up of the real screen (HTML, so it stays crisp and light).
function InterestsArt() {
  const tiles = [
    { id: 'biology', label: 'Biology', n: 1 },
    { id: 'chemistry', label: 'Chemistry', n: 2 },
    { id: 'neuroscience', label: 'Neuroscience', n: 0 },
  ]
  return (
    <div className="hwc-art hwc-interests" aria-hidden="true">
      {tiles.map((t) => (
        <span key={t.id} className={`hwc-tile ${t.n ? 'is-on' : ''}`}>
          {t.n > 0 && <i className="hwc-order">{t.n}</i>}
          <img src={`/assets/fields/${t.id}.png`} alt="" width="48" height="48" />
          <b>{t.label}</b>
        </span>
      ))}
    </div>
  )
}

function GradeArt() {
  return (
    <div className="hwc-art hwc-grade" aria-hidden="true">
      <div className="hwc-seg">
        <span className="is-on">High school</span>
        <span>Undergrad</span>
      </div>
      <div className="hwc-grades">
        {[9, 10, 11, 12].map((g) => (
          <span key={g} className={g === 10 ? 'is-on' : ''}>{g}</span>
        ))}
      </div>
      <span className="hwc-note">Only programs open to Grade 10</span>
    </div>
  )
}

function ResultArt() {
  return (
    <div className="hwc-art hwc-result" aria-hidden="true">
      <div className="hwc-card">
        <span className="hwc-logo"><img src="/assets/fields/biology.png" alt="" width="34" height="34" /></span>
        <span className="hwc-card-text">
          <b>Summer Research Program</b>
          <small>Sunnybrook Research Institute</small>
          <em>You qualify</em>
        </span>
        <span className="hwc-mark" />
      </div>
      <div className="hwc-card hwc-card--ghost">
        <span className="hwc-logo" />
        <span className="hwc-card-text"><b>Lab Internship</b><small>Mount Sinai</small></span>
      </div>
    </div>
  )
}

const STEPS = [
  { tag: 'STEP 1', title: 'Pick your interests', desc: 'Up to three. Your first pick counts the most.', Art: InterestsArt },
  { tag: 'STEP 2', title: 'Tell us your grade', desc: 'We only show programs you can apply to.', Art: GradeArt },
  { tag: 'STEP 3', title: 'Browse and save', desc: 'Filter, check the map, bookmark the good ones.', Art: ResultArt },
]

export default function HowItWorks() {
  return (
    <section className="hw container" id="how-it-works">
      <div className="hw-head">
        <h2 className="hw-title">Less searching,<br />more <span className="hw-hl">researching.</span></h2>
        <p className="hw-sub">Follow three quick steps to a short list of research programs that fit you.</p>
      </div>

      <div className="hwc-row">
        {STEPS.map(({ tag, title, desc, Art }) => (
          <article className="hwc" key={tag}>
            <span className="hwc-tag">[{tag}]</span>
            <h3 className="hwc-title">{title}</h3>
            <p className="hwc-desc">{desc}</p>
            <Art />
          </article>
        ))}
      </div>

      <div className="hwc-cta">
        <span className="th-cta-pixel">
          <InterviewCta className="th-cta-btn">
            <span className="th-cta-label">Find my free opportunities</span>
            <span className="th-cta-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </InterviewCta>
        </span>
      </div>
    </section>
  )
}
