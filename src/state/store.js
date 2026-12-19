import { create } from 'zustand'
import { WORLD } from '../world/layout.js'

// Values that change every frame live here, outside React, so the scene
// can read them in useFrame without re-rendering anything.
export const runtime = {
  night: 0, // final night amount used by the scene (0 day, 1 night)
  nightToggle: 0, // tweened by the toggle
  scroll: 0, // raw journey progress 0..1
  smooth: 0, // smoothed journey progress
  pointer: { x: 0, y: 0 },
  portalBoost: 0, // 0..1, portal surge
  glow: 1, // emissive multiplier
  world: null, // generated world data
  reducedMotion: false,
}

function initialTheme() {
  try {
    const saved = localStorage.getItem('mc-theme')
    if (saved === 'day' || saved === 'night') return saved
  } catch {
    // storage blocked: fall back to day
  }
  return 'day'
}

export const useStore = create((set) => ({
  theme: initialTheme(),
  setTheme: (theme) => {
    try {
      localStorage.setItem('mc-theme', theme)
    } catch {
      // ignore
    }
    set({ theme })
  },
  stage: 'Generating world',
  progress: 0,
  worldReady: false,
  sceneReady: false,
  intro: false, // loader gone, intro animation may play
  activeStop: 'home',
  touring: false,
  menuOpen: false,
  setProgress: (stage, progress) => set({ stage, progress }),
  setWorldReady: () => set({ worldReady: true }),
  setSceneReady: () => set({ sceneReady: true }),
  setIntro: () => set({ intro: true }),
  setActiveStop: (activeStop) => set({ activeStop }),
  setTouring: (touring) => set({ touring }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
}))

// Height lookup for the generated world (top of the highest block).
export function heightAt(x, z) {
  const w = runtime.world
  if (!w) return 0
  const gx = Math.floor(x) - WORLD.X0
  const gz = Math.floor(z) - WORLD.Z0
  if (gx < 0 || gx >= WORLD.W || gz < 0 || gz >= WORLD.D) return 0
  return w.colMax[gx + WORLD.W * gz]
}

export function groundAt(x, z) {
  const w = runtime.world
  if (!w) return 0
  const gx = Math.floor(x) - WORLD.X0
  const gz = Math.floor(z) - WORLD.Z0
  if (gx < 0 || gx >= WORLD.W || gz < 0 || gz >= WORLD.D) return 0
  return w.ground[gx + WORLD.W * gz]
}

let started = false
export function startWorldGeneration() {
  if (started) return
  started = true
  const worker = new Worker(new URL('../world/world.worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = (e) => {
    const msg = e.data
    if (msg.type === 'progress') {
      useStore.getState().setProgress(msg.stage, msg.p)
    } else if (msg.type === 'done') {
      runtime.world = msg.world
      if (import.meta.env.DEV) console.info(`[world] generated in ${msg.ms} ms`)
      useStore.getState().setProgress('Lighting lanterns', 0.98)
      useStore.getState().setWorldReady()
      worker.terminate()
    }
  }
  worker.onerror = (err) => {
    console.error('World generation failed', err)
    useStore.getState().setProgress('The world failed to generate. Reload the page to try again.', 0)
  }
  worker.postMessage('go')
}

if (import.meta.env.DEV) window.__mc = { runtime, useStore }
