import { useEffect, useRef } from 'react'
import { AnimatePresence } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { runtime, useStore } from '../state/store.js'
import { goToStop, stopTour } from '../state/nav.js'
import { STOPS, stopAt } from '../world/journey.js'
import About from './About.jsx'
import Projects from './Projects.jsx'
import Experience from './Experience.jsx'
import Contact from './Contact.jsx'
import PixelButton from './PixelButton.jsx'

// Keeps scroll, camera progress, the hero fade and the active stop in sync.
function useScrollSync() {
  const setActiveStop = useStore((s) => s.setActiveStop)
  useEffect(() => {
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        runtime.scroll = self.progress
      },
    })
    runtime.scroll = st.progress
    const root = document.documentElement
    const hero = document.querySelector('.hero')
    let lastO = -1
    let lastStop = null
    const tick = () => {
      const s = runtime.smooth
      const o = 1 - Math.min(1, Math.max(0, (s - 0.004) / 0.03))
      if (Math.abs(o - lastO) > 0.005) {
        lastO = o
        root.style.setProperty('--hero-o', o.toFixed(3))
        hero?.classList.toggle('hidden-ui', o < 0.02)
      }
      // follow the target scroll for panels so they respond promptly
      const stop = stopAt(runtime.scroll)
      if (stop !== lastStop) {
        lastStop = stop
        setActiveStop(stop)
      }
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      st.kill()
    }
  }, [setActiveStop])
}

function PanelFor({ stop }) {
  if (stop === 'about') return <About key="about" />
  if (stop?.startsWith('proj-')) return <Projects key={stop} projectId={stop.slice(5)} />
  if (stop === 'experience') return <Experience key="experience" />
  if (stop === 'contact') return <Contact key="contact" />
  return null
}

export default function Journey() {
  useScrollSync()
  const activeStop = useStore((s) => s.activeStop)
  const touring = useStore((s) => s.touring)
  const intro = useStore((s) => s.intro)
  const spacer = useRef()

  return (
    <>
      {/* scroll distance that drives the camera; one screen per leg */}
      <div ref={spacer} aria-hidden="true" style={{ height: `${(STOPS.length - 1) * 125 + 100}vh` }} />

      <AnimatePresence mode="wait">{intro && activeStop && activeStop !== 'home' && <PanelFor stop={activeStop} />}</AnimatePresence>

      {intro && (
        <nav
          className="rail"
          aria-label="Places in this world"
          style={{ opacity: activeStop === 'home' ? 0 : 1, pointerEvents: activeStop === 'home' ? 'none' : 'auto' }}
        >
          {STOPS.map((s) => (
            <button
              key={s.id}
              aria-current={activeStop === s.id ? 'true' : 'false'}
              aria-label={`Go to ${s.label}`}
              onClick={() => goToStop(s.id)}
            >
              <span className="tip">{s.label}</span>
            </button>
          ))}
        </nav>
      )}

      {touring && (
        <div className="toast" role="status">
          <span>Touring the world. Scroll or press any key to explore on your own.</span>
          <PixelButton className="small" arrow={null} onClick={stopTour}>
            Stop tour
          </PixelButton>
        </div>
      )}
    </>
  )
}
