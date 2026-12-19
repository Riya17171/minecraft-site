import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { runtime, useStore } from './store.js'
import { STOPS, STOP_IDS, stopS } from '../world/journey.js'

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin)

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight

export function yForStop(id) {
  return Math.round(stopS(id) * maxScroll())
}

// Fly the camera to a stop by scrolling the page there.
export function goToStop(id) {
  stopTour()
  const y = yForStop(id)
  const dist = Math.abs(window.scrollY - y) / window.innerHeight
  const duration = runtime.reducedMotion ? 0 : Math.min(4.2, 1.3 + dist * 0.32)
  gsap.to(window, { scrollTo: { y, autoKill: true }, duration, ease: 'power2.inOut' })
}

export function nextStopId(id) {
  const i = STOP_IDS.indexOf(id)
  return i >= 0 && i < STOP_IDS.length - 1 ? STOP_IDS[i + 1] : null
}

export function stopLabel(id) {
  return STOPS.find((s) => s.id === id)?.label ?? ''
}

// Guided tour: glide through every stop and pause at each one.
let tour = null
const cancelEvents = ['wheel', 'touchstart', 'keydown']

function onUserTakeover() {
  stopTour()
}

export function startTour() {
  stopTour()
  useStore.getState().setTouring(true)
  const tl = gsap.timeline({ onComplete: () => stopTour() })
  STOP_IDS.slice(1).forEach((id, i) => {
    tl.to(window, {
      scrollTo: { y: () => yForStop(id), autoKill: false },
      duration: runtime.reducedMotion ? 0 : i === 0 ? 3.4 : 3,
      ease: 'power2.inOut',
    })
    tl.to({}, { duration: 4 })
  })
  tour = tl
  // let the click that started the tour finish before listening
  setTimeout(() => {
    if (tour !== tl) return
    cancelEvents.forEach((ev) => window.addEventListener(ev, onUserTakeover, { passive: true, once: true }))
  }, 50)
}

export function stopTour() {
  if (!tour) return
  tour.kill()
  tour = null
  cancelEvents.forEach((ev) => window.removeEventListener(ev, onUserTakeover))
  useStore.getState().setTouring(false)
}

if (import.meta.env.DEV) window.__mcNav = { goToStop, yForStop, startTour, stopTour }
