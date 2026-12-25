import { Link, useRouter } from '../lib/router'
import InterviewCta from './InterviewCta'

export default function Navbar() {
  const { path, navigate } = useRouter()

  // "How it works" now lives as a section on the homepage — scroll to it directly when
  // already there, otherwise navigate home first and land on it once rendered. Can't use
  // the shared <Link>, which always navigates before this handler runs.
  function handleHowItWorksClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (path === '/') {
      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    navigate('/')
    setTimeout(() => {
      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  return (
    <div className="site-nav-bar">
      <div className="site-nav container">
        <Link className="brand" to="/" aria-label="Researchly home">
          <img src="/assets/mascot-logo.png" alt="Researchly" />
          <span>Researchly</span>
        </Link>
        <div className="nav-right">
          <a className="nav-link" href="/how-it-works" onClick={handleHowItWorksClick}>
            How it works
          </a>
          <Link className="nav-link" to="/contact">
            Contact
          </Link>
          {/* Professor Finder is hidden for now (see SHOW_PROFESSOR_FINDER in App.jsx) */}
          <span className="th-cta-pixel">
            <InterviewCta className="th-cta-btn">
              <span className="th-cta-label">Get your Opportunities</span>
              <span className="th-cta-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </span>
            </InterviewCta>
          </span>
        </div>
      </div>
    </div>
  )
}
