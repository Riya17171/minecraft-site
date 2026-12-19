import { useStore } from '../state/store.js'

function SunIcon({ size = 16 }) {
  return (
    <svg className="pixel-icon" width={size} height={size} viewBox="0 0 8 8" aria-hidden="true">
      <rect x="2" y="2" width="4" height="4" fill="#ffd36a" />
      <rect x="3" y="0" width="2" height="1" fill="#ffd36a" />
      <rect x="3" y="7" width="2" height="1" fill="#ffd36a" />
      <rect x="0" y="3" width="1" height="2" fill="#ffd36a" />
      <rect x="7" y="3" width="1" height="2" fill="#ffd36a" />
      <rect x="1" y="1" width="1" height="1" fill="#ffb347" />
      <rect x="6" y="1" width="1" height="1" fill="#ffb347" />
      <rect x="1" y="6" width="1" height="1" fill="#ffb347" />
      <rect x="6" y="6" width="1" height="1" fill="#ffb347" />
    </svg>
  )
}

function MoonIcon({ size = 16 }) {
  return (
    <svg className="pixel-icon" width={size} height={size} viewBox="0 0 8 8" aria-hidden="true">
      <rect x="1" y="1" width="6" height="6" fill="#eef2ff" />
      <rect x="2" y="2" width="2" height="2" fill="#b9c8ee" />
      <rect x="5" y="4" width="1" height="2" fill="#b9c8ee" />
      <rect x="3" y="5" width="1" height="1" fill="#c9d5f3" />
    </svg>
  )
}

export default function DayNightToggle() {
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  const night = theme === 'night'
  return (
    <button
      type="button"
      className="daynight"
      aria-pressed={night}
      aria-label={night ? 'Switch to day' : 'Switch to night'}
      title={night ? 'Switch to day' : 'Switch to night'}
      onClick={() => setTheme(night ? 'day' : 'night')}
    >
      <span className="daynight-ghost" style={{ left: 8 }}>
        <SunIcon size={14} />
      </span>
      <span className="daynight-ghost" style={{ right: 8 }}>
        <MoonIcon size={14} />
      </span>
      <span className="daynight-knob">{night ? <MoonIcon /> : <SunIcon />}</span>
    </button>
  )
}
