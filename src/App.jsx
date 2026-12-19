import { useEffect } from 'react'
import gsap from 'gsap'
import { runtime, useStore, startWorldGeneration } from './state/store.js'
import MinecraftWorld from './components/MinecraftWorld.jsx'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import Journey from './components/Journey.jsx'
import Loader from './components/Loader.jsx'

export default function App() {
  const theme = useStore((s) => s.theme)
  const intro = useStore((s) => s.intro)

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => (runtime.reducedMotion = mq.matches)
    apply()
    mq.addEventListener('change', apply)
    runtime.nightToggle = useStore.getState().theme === 'night' ? 1 : 0
    startWorldGeneration()
    return () => mq.removeEventListener('change', apply)
  }, [])

  // the day/night switch: one long, eased blend of the whole world
  useEffect(() => {
    const target = theme === 'night' ? 1 : 0
    if (runtime.nightToggle === target) return
    gsap.to(runtime, {
      nightToggle: target,
      duration: runtime.reducedMotion ? 0.3 : 2.6,
      ease: 'sine.inOut',
      overwrite: true,
    })
  }, [theme])

  // keep the page still until the world is on screen
  useEffect(() => {
    document.documentElement.classList.toggle('locked', !intro)
  }, [intro])

  return (
    <>
      <MinecraftWorld />
      <Navbar />
      <main>
        <Hero />
        <Journey />
      </main>
      <Loader />
    </>
  )
}
