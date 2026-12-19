import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useStore } from '../state/store.js'
import { goToStop } from '../state/nav.js'
import { profile } from '../data/profile.js'
import DayNightToggle from './DayNightToggle.jsx'
import PixelButton from './PixelButton.jsx'
import Socials from './Socials.jsx'

const LINKS = [
  { label: 'Home', stop: 'home', match: (s) => s === 'home' },
  { label: 'About', stop: 'about', match: (s) => s === 'about' },
  { label: 'Projects', stop: 'proj-raftis', match: (s) => s?.startsWith('proj-') },
  { label: 'Contact', stop: 'contact', match: (s) => s === 'contact' },
]

export default function Navbar() {
  const activeStop = useStore((s) => s.activeStop)
  const menuOpen = useStore((s) => s.menuOpen)
  const setMenuOpen = useStore((s) => s.setMenuOpen)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen, setMenuOpen])

  const go = (stop) => {
    setMenuOpen(false)
    goToStop(stop)
  }

  return (
    <>
      <header className="site-nav">
        <button className="logo" onClick={() => go('home')} aria-label={`${profile.brand}, back to the main menu`}>
          {profile.brand}
        </button>
        <nav aria-label="Main" className="hidden items-center gap-[clamp(22px,2.4vw,40px)] md:flex">
          {LINKS.map((l) => (
            <button key={l.label} className="nav-link" aria-current={l.match(activeStop) ? 'true' : 'false'} onClick={() => go(l.stop)}>
              {l.label}
            </button>
          ))}
          <DayNightToggle />
        </nav>
        <div className="flex items-center gap-3 md:hidden">
          <DayNightToggle />
          <button className="pixel-btn small" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            Menu
          </button>
        </div>
      </header>

      <Socials />

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="menu-sheet md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {LINKS.map((l, i) => (
              <motion.div key={l.label} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.04 * i }}>
                <PixelButton onClick={() => go(l.stop)}>{l.label}</PixelButton>
              </motion.div>
            ))}
            <PixelButton arrow={null} onClick={() => setMenuOpen(false)}>
              Close
            </PixelButton>
            <Socials layout="row" />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
