import { useRouter } from '../lib/router'

// Every "start" button on the site goes straight into the interview (no mode-picker in between).
// Still a real <a href="/interview">, so middle-click / open-in-new-tab / no-JS all work.
export default function InterviewCta({ className, children }) {
  const { navigate } = useRouter()

  function handleClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate('/interview')
  }

  return (
    <a href="/interview" className={className} onClick={handleClick}>
      {children}
    </a>
  )
}
