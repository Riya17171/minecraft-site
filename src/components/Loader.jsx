import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { runtime, useStore } from '../state/store.js'
import { profile } from '../data/profile.js'

const SEGMENTS = 24

// Shows real generation progress, then dissolves block by block into the world.
export default function Loader() {
  const stage = useStore((s) => s.stage)
  const progress = useStore((s) => s.progress)
  const worldReady = useStore((s) => s.worldReady)
  const sceneReady = useStore((s) => s.sceneReady)
  const setIntro = useStore((s) => s.setIntro)
  const [fontsReady, setFontsReady] = useState(false)
  const [gone, setGone] = useState(false)
  const root = useRef()

  const grid = useMemo(() => {
    const size = Math.max(48, Math.round(Math.min(window.innerWidth, window.innerHeight) / 9))
    return { cols: Math.ceil(window.innerWidth / size), rows: Math.ceil(window.innerHeight / size) }
  }, [])

  useEffect(() => {
    let alive = true
    document.fonts.ready.then(() => alive && setFontsReady(true))
    return () => {
      alive = false
    }
  }, [])

  const ready = worldReady && sceneReady && fontsReady
  const shown = ready ? 1 : Math.min(0.98, progress)

  useEffect(() => {
    if (!ready) return
    const el = root.current
    const tl = gsap.timeline({
      delay: 0.35,
      onComplete: () => setGone(true),
    })
    if (runtime.reducedMotion) {
      tl.to(el, { autoAlpha: 0, duration: 0.3 })
      tl.call(setIntro, [], 0.1)
      return () => tl.kill()
    }
    tl.to(el.querySelector('.loader-body'), { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in' })
      .call(setIntro, [], '+=0.05')
      .to(
        el.querySelectorAll('.loader-cells div'),
        { autoAlpha: 0, duration: 0.12, ease: 'steps(2)', stagger: { amount: 1.05, from: 'random' } },
        '<',
      )
    return () => tl.kill()
  }, [ready, setIntro])

  if (gone) return null
  return (
    <div ref={root} className="loader" role="status" aria-live="polite" aria-label="Loading the world">
      <div className="loader-cells" style={{ gridTemplateColumns: `repeat(${grid.cols}, 1fr)` }} aria-hidden="true">
        {Array.from({ length: grid.cols * grid.rows }, (_, i) => (
          <div key={i} />
        ))}
      </div>
      <div className="loader-body">
        <div className="loader-title">{profile.brand}</div>
        <div className="loader-bar" aria-hidden="true">
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <i key={i} className={i < Math.round(shown * SEGMENTS) ? 'on' : ''} />
          ))}
        </div>
        <div className="loader-stage">{ready ? 'Entering the world' : stage}</div>
      </div>
    </div>
  )
}
