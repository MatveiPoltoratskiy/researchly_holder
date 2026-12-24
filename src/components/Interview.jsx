import { useEffect, useRef, useState } from 'react'
import { useRouter } from '../lib/router'
import { DISPLAYED_FIELDS, FIELD_DISPLAY as FIELD_META } from '../data/fields'
import { searchCities } from '../data/worldCities'
import { explorerHandoffFromAnswers } from '../lib/matchOpportunities'
import { setInterviewFilters } from '../lib/interviewHandoff'
import { saveProfile, MAX_INTERESTS } from '../lib/profile'
import { markInterviewDone } from '../lib/activityTracking'
import Glyph from './InterviewIcons'
import SymbolField from './SymbolField'

// Discovery is two required decisions (interests, exact academic level) plus an OPTIONAL location
// step, then straight to the explorer. Everything else (format, pay, timeline, experience) now
// lives as filters inside the explorer, so nobody has to answer eight questions before seeing the
// catalogue. The option lists below are still exported because the voice interview's parser reads
// them.
const TOTAL_STEPS = 3
const STEP_LABELS = ['Interests', 'Academic level', 'Location (optional)']

export const OPP_TYPES = [
  { id: 'research-internship', glyph: 'magnifier', label: 'Research internship', desc: 'Hands-on work in a real lab or research group' },
  { id: 'summer-program', glyph: 'calendar', label: 'Summer program', desc: 'A structured multi-week program, often with a cohort' },
  { id: 'year-round-program', glyph: 'refresh', label: 'Year-round program', desc: 'An ongoing commitment during the school year' },
]

// glyph + color give each group its own identity at a glance (a school building for
// high school, a grad cap for undergrad) instead of the two groups reading as one
// undifferentiated list of eight numbered rows — teal for HS keeps it distinct from the
// orange already used everywhere else for grade/experience, while undergrad keeps that
// existing orange rather than inventing a third color with nothing to anchor it to
export const LEVEL_GROUPS = [
  {
    label: 'High school',
    glyph: 'schoolBuilding',
    color: 'var(--teal-deep)',
    items: [
      { id: 'hs-9', num: '9', label: 'Grade 9' },
      { id: 'hs-10', num: '10', label: 'Grade 10' },
      { id: 'hs-11', num: '11', label: 'Grade 11' },
      { id: 'hs-12', num: '12', label: 'Grade 12' },
    ],
  },
  {
    label: 'Undergrad',
    glyph: 'gradCap',
    color: 'var(--cover)',
    items: [
      { id: 'ugrad-1', num: '1', label: '1st year' },
      { id: 'ugrad-2', num: '2', label: '2nd year' },
      { id: 'ugrad-3', num: '3', label: '3rd year' },
      { id: 'ugrad-4', num: '4', label: '4th year' },
    ],
  },
]

export const EXPERIENCE_LEVELS = [
  { id: 'exploring', num: '1', label: 'Exploring', desc: "New to this, still figuring out what excites me" },
  { id: 'some-experience', num: '2', label: 'Some experience', desc: 'A class project, a club, or dabbling on my own' },
  { id: 'regular-practice', num: '3', label: 'Regular practice', desc: "Stuck with it: coursework, competitions, self-study" },
  { id: 'experienced', num: '4', label: 'Experienced', desc: 'Prior research, publications, or advanced coursework' },
]

export const PAID_PREFS = [
  { id: 'paid-only', glyph: 'dollarCoin', label: 'Paid only', desc: 'I need this to come with a stipend or salary' },
  { id: 'free-to-attend', glyph: 'priceTag', label: 'Free to attend', desc: 'It just needs to cost nothing to join' },
  { id: 'doesnt-matter', glyph: 'either', label: "Doesn't matter", desc: 'Show me everything' },
]


// Location is meant to stay at city/zip granularity (see the "City or zip works" copy
// below) — matching only needs that much precision, and a typed street address is both
// unnecessary detail and more than we want to ask a student to hand over. This is a
// heuristic, not a full address parser: a leading house number followed by a street-suffix
// word, or an apartment/suite/unit marker, is enough to catch the common cases without
// flagging a plain city name or zip/postal code (neither has a street-suffix word).
const STREET_ADDRESS_RE =
  /^\s*\d+[a-z]?\s+\S+.*\b(st(reet)?|ave(nue)?|rd|road|blvd|boulevard|dr(ive)?|ln|lane|way|ct|court|pl(ace)?|terr(ace)?|cir(cle)?|cres(cent)?|hwy|highway|pkwy|parkway|trl|trail|sq(uare)?|alley|loop)\b/i
const ADDRESS_UNIT_RE = /\b(apt|apartment|suite|ste|unit)\.?\s*#?\s*\d+|#\d+/i

function looksLikeStreetAddress(value) {
  const v = value.trim()
  if (!v) return false
  return STREET_ADDRESS_RE.test(v) || ADDRESS_UNIT_RE.test(v)
}

function OptionCheck() {
  return (
    <svg className="interview-option-check" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="interview-option-check-ring" cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle className="interview-option-check-fill" cx="12" cy="12" r="9" fill="currentColor" />
      <path className="interview-option-check-mark" d="M8 12.5l2.6 2.6L16 9.5" fill="none" stroke="var(--cream)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// shared tile used by step 4 (grade) and step 6 (experience) — a big number badge
// instead of a glyph, always in a single vertical column. `color` is optional (defaults
// to the standard orange via CSS) — step 4 uses it to tint each grade group distinctly.
function NumberRow({ num, label, desc, color, selected, onClick }) {
  return (
    <button
      type="button"
      className={`interview-option-row interview-option-row--num ${selected ? 'is-selected' : ''}`}
      style={color ? { '--field-color': color } : undefined}
      onClick={onClick}
    >
      <span className="interview-num-badge">{num}</span>
      <span className="interview-option-main">
        <span className="interview-option-label">{label}</span>
        {desc && <span className="interview-option-desc">{desc}</span>}
      </span>
      <OptionCheck />
    </button>
  )
}


// one tappable interest tile; the number badge shows pick order (1 = primary interest)
function InterestTile({ f, order, disabled, onClick }) {
  const meta = FIELD_META[f.id] || { glyph: 'magnifier', color: 'var(--cover)' }
  return (
    <button
      type="button"
      className={`interview-field-card ${order ? 'is-selected' : ''}`}
      style={{ '--field-color': meta.color }}
      aria-pressed={Boolean(order)}
      disabled={disabled}
      onClick={onClick}
    >
      {order > 0 && <span className="interview-field-order" aria-label={order === 1 ? 'Primary interest' : `Interest ${order}`}>{order}</span>}
      <span className="interview-field-icon">
        <Glyph name={meta.glyph} size={28} />
      </span>
      <span className="interview-field-label">{f.label}</span>
      <span className="interview-field-blurb">{f.blurb}</span>
    </button>
  )
}

export default function Interview() {
  const { navigate } = useRouter()

  const [step, setStep] = useState(1)
  const [interests, setInterests] = useState([])
  const [track, setTrack] = useState(null) // 'hs' | 'ugrad'
  const [level, setLevel] = useState(null) // exact: hs-9 ... ugrad-4
  const [location, setLocation] = useState('')
  const [locationCoords, setLocationCoords] = useState(null)
  const [locationStatus, setLocationStatus] = useState('idle') // idle | loading | granted | denied | unsupported
  const [locationTooSpecific, setLocationTooSpecific] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [finishing, setFinishing] = useState(false)

  // a typed/picked city geocodes in the background; finishing awaits it (bounded) so the explorer
  // map can still centre on the student
  const geocodePromiseRef = useRef(null)

  function toggleInterest(id) {
    setInterests((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id)
      if (cur.length >= MAX_INTERESTS) return cur
      return [...cur, id]
    })
  }

  function pickTrack(t) {
    setTrack(t)
    if (level && !level.startsWith(t === 'hs' ? 'hs' : 'ugrad')) setLevel(null)
  }

  function goBack() {
    setStep((n) => Math.max(1, n - 1))
  }

  // Location is explicit-action only: the browser permission prompt appears when the student
  // presses "Use my location", never on entering the step.
  function requestLocation() {
    if (!navigator.geolocation) {
      setLocationStatus('unsupported')
      return
    }
    setLocationStatus('loading')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        let label = 'Current location'
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`,
            { headers: { Accept: 'application/json' } }
          )
          const data = await res.json()
          const a = data?.address || {}
          const city = a.city || a.town || a.village || a.municipality || a.county
          const region = a.state || a.region || a.country
          label = [city, region].filter(Boolean).join(', ') || label
        } catch {
          // label stays generic
        }
        setLocation(label)
        setLocationCoords({ lat: latitude, lon: longitude })
        setLocationStatus('granted')
      },
      () => setLocationStatus('denied'),
      { timeout: 8000 }
    )
  }

  function handleLocationInputChange(value) {
    // typing invalidates coordinates from an earlier geolocation grant
    setLocation(value)
    setLocationCoords(null)
    setLocationStatus('idle')
    setLocationTooSpecific(looksLikeStreetAddress(value))
    const matches = searchCities(value)
    setSuggestions(matches)
    setShowSuggestions(matches.length > 0)
  }

  async function geocodeLocation(cityText) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 4000)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityText)}&limit=1`,
        { headers: { Accept: 'application/json' }, signal: controller.signal }
      )
      const data = await res.json()
      const hit = data?.[0]
      if (!hit) return null
      const coords = { lat: parseFloat(hit.lat), lon: parseFloat(hit.lon) }
      setLocationCoords((cur) => cur || coords)
      return coords
    } catch {
      return null // best-effort: no coordinates just means no distance ranking
    } finally {
      clearTimeout(timeout)
    }
  }

  function pickSuggestion(city) {
    setLocation(city)
    setLocationCoords(null)
    setSuggestions([])
    setShowSuggestions(false)
    setLocationTooSpecific(false)
    geocodePromiseRef.current = geocodeLocation(city)
  }

  function clearLocation() {
    setLocation('')
    setLocationCoords(null)
    setLocationStatus('idle')
    setLocationTooSpecific(false)
    geocodePromiseRef.current = null
  }

  // hands the canonical profile to the explorer and goes there: no loading screen, no
  // intermediate "top eight" gate
  async function finish({ withLocation }) {
    if (finishing || !level || interests.length === 0) return
    setFinishing(true)
    let coords = withLocation ? locationCoords : null
    if (withLocation && !coords && location.trim() && !locationTooSpecific) {
      coords = await (geocodePromiseRef.current || geocodeLocation(location.trim()))
    }
    const profile = {
      interests,
      level,
      location: withLocation && coords ? location.trim() : '',
      locationCoords: coords || null,
    }
    saveProfile(profile)
    markInterviewDone()
    setInterviewFilters(explorerHandoffFromAnswers(profile))
    navigate('/opportunities')
  }

  const activeLevelGroup = LEVEL_GROUPS.find((g) => (track === 'hs' ? g.label === 'High school' : g.label === 'Undergrad'))
  const locationReady = location.trim() && !locationTooSpecific

  return (
    <section className="interview-page">
      <div className="interview-symbol-field" aria-hidden="true">
        <SymbolField
          rows={7}
          cols={16}
          opacityRange={[0.14, 0.22]}
          fontSizeRange={[16, 26]}
          colors={['var(--symbol-tan)', 'var(--cover-dark)', 'var(--ribbon)', 'var(--navy)', 'var(--gold)']}
        />
      </div>
      <button type="button" className="interview-back-float" onClick={goBack} disabled={step === 1}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <use href="#icon-arrow" transform="rotate(180 12 12)" />
        </svg>
        Back
      </button>
      <div className="container interview-container">
        <div className="interview-progress-row">
          <span className="interview-progress-label">
            {STEP_LABELS[step - 1]} · {step} of {TOTAL_STEPS}
          </span>
        </div>
        <div className="interview-progress-track" aria-hidden="true">
          <div className="interview-progress-fill" style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
        </div>

        <div className="interview-card" key={step}>
          <div className="interview-card-head">
            {step === 1 && (
              <>
                <h1 className="interview-question">What are you interested in?</h1>
                <p className="interview-subtext">Choose up to three. Your first pick is your main interest. You can change these later.</p>
              </>
            )}
            {step === 2 && (
              <>
                <h1 className="interview-question">What&rsquo;s your academic level?</h1>
                <p className="interview-subtext">We only show programs you can apply to at your exact grade or year.</p>
              </>
            )}
            {step === 3 && (
              <>
                <h1 className="interview-question">Where would you like to search?</h1>
                <p className="interview-subtext">Optional. Add a city to see nearby programs first, or browse anywhere.</p>
              </>
            )}
          </div>

          <div className="interview-card-scroll">
            {step === 1 && (
              <div className="interview-grid interview-grid--field">
                {DISPLAYED_FIELDS.map((f) => {
                  const idx = interests.indexOf(f.id)
                  return (
                    <InterestTile
                      key={f.id}
                      f={f}
                      order={idx + 1}
                      disabled={idx === -1 && interests.length >= MAX_INTERESTS}
                      onClick={() => toggleInterest(f.id)}
                    />
                  )
                })}
              </div>
            )}

            {step === 2 && (
              <>
                <div className="interview-track-row">
                  {LEVEL_GROUPS.map((g) => {
                    const id = g.label === 'High school' ? 'hs' : 'ugrad'
                    return (
                      <button
                        type="button"
                        key={id}
                        className={`interview-field-card interview-track-card ${track === id ? 'is-selected' : ''}`}
                        style={{ '--field-color': g.color }}
                        aria-pressed={track === id}
                        onClick={() => pickTrack(id)}
                      >
                        <span className="interview-field-icon">
                          <Glyph name={g.glyph} size={28} />
                        </span>
                        <span className="interview-field-label">{g.label === 'High school' ? 'High school' : 'Undergraduate'}</span>
                        <span className="interview-field-blurb">{id === 'hs' ? 'Grades 9–12' : 'Years 1–4'}</span>
                      </button>
                    )
                  })}
                </div>
                {activeLevelGroup && (
                  <div className="interview-level-group">
                    <span className="interview-level-group-label" style={{ '--field-color': activeLevelGroup.color }}>
                      {track === 'hs' ? 'Which grade?' : 'Which year?'}
                    </span>
                    <div className="interview-option-list interview-grade-grid">
                      {activeLevelGroup.items.map((item) => (
                        <NumberRow
                          key={item.id}
                          num={item.num}
                          label={item.label}
                          color={activeLevelGroup.color}
                          selected={level === item.id}
                          onClick={() => setLevel(item.id)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {step === 3 && (
              <div className="interview-location-form">
                <div className="interview-location-input-wrap">
                  <span className="interview-location-input-emoji">
                    <Glyph name="pin" size={20} />
                  </span>
                  <input
                    type="text"
                    className="interview-location-input"
                    placeholder={locationStatus === 'loading' ? 'Locating you…' : 'Enter a city or postal code'}
                    value={location}
                    disabled={locationStatus === 'loading'}
                    onChange={(e) => handleLocationInputChange(e.target.value)}
                    onFocus={() => setSuggestions(searchCities(location))}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 120)}
                    autoComplete="off"
                  />
                  {locationStatus === 'loading' && <span className="interview-location-spinner" aria-hidden="true" />}
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="interview-location-suggestions">
                      {suggestions.map((city) => (
                        <button type="button" key={city} className="interview-location-suggestion" onMouseDown={() => pickSuggestion(city)}>
                          <Glyph name="pin" size={15} />
                          {city}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="interview-location-choices">
                  <button type="button" className="interview-secondary-btn" onClick={requestLocation} disabled={locationStatus === 'loading'}>
                    <Glyph name="pin" size={16} />
                    Use my location
                  </button>
                  {location.trim() && (
                    <button type="button" className="interview-secondary-btn" onClick={clearLocation}>
                      Clear
                    </button>
                  )}
                </div>

                {locationTooSpecific && (
                  <p className="interview-location-note">Just the city or postal code works. No street address needed.</p>
                )}
                {locationStatus === 'denied' && (
                  <p className="interview-location-note">Location access was blocked. Type a city above, or browse anywhere.</p>
                )}
                {locationStatus === 'unsupported' && (
                  <p className="interview-location-note">This browser can&rsquo;t share a location. Type a city above, or browse anywhere.</p>
                )}
                {locationStatus === 'granted' && locationCoords && (
                  <p className="interview-location-note interview-location-note--ok">Using {location}.</p>
                )}
              </div>
            )}
          </div>

          <div className="interview-step-actions">
            {step === 1 && (
              <button type="button" className="interview-continue-btn" disabled={interests.length === 0} onClick={() => setStep(2)}>
                Continue
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-arrow" /></svg>
              </button>
            )}
            {step === 2 && (
              <>
                <button type="button" className="interview-continue-btn" disabled={!level || finishing} onClick={() => finish({ withLocation: false })}>
                  {finishing ? 'Opening…' : 'Show opportunities'}
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-arrow" /></svg>
                </button>
                <button type="button" className="interview-text-btn" disabled={!level} onClick={() => setStep(3)}>
                  Add a location first (optional)
                </button>
              </>
            )}
            {step === 3 && (
              <>
                <button type="button" className="interview-continue-btn" disabled={finishing || (location.trim() ? !locationReady : false)} onClick={() => finish({ withLocation: Boolean(locationReady) })}>
                  {finishing ? 'Opening…' : location.trim() ? 'Show opportunities near me' : 'Show opportunities'}
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-arrow" /></svg>
                </button>
                <button type="button" className="interview-text-btn" disabled={finishing} onClick={() => finish({ withLocation: false })}>
                  Browse anywhere
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
