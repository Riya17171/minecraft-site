// The camera route through the world. Scroll progress s (0..1) is mapped to
// a position along a spline that passes through every stop, holding still
// at each stop long enough to read its panel.

import * as THREE from 'three'
import { HERO, COTTAGE, PROJECT_SITES, PORTAL } from './layout.js'

const deg = THREE.MathUtils.degToRad

// Camera pose that frames a subject, leaving room for the panel on the left.
function frame([sx, sy, sz], yaw, dist, elev, shift = 0, look = 0) {
  const y = deg(yaw)
  const e = deg(elev)
  const pos = [sx + Math.sin(y) * Math.cos(e) * dist, sy + Math.sin(e) * dist, sz + Math.cos(y) * Math.cos(e) * dist]
  const right = [Math.cos(y), 0, -Math.sin(y)]
  const target = [sx - right[0] * shift, sy + look, sz - right[2] * shift]
  return { pos, target }
}

const site = (id) => PROJECT_SITES.find((s) => s.id === id)

export const STOPS = [
  { id: 'home', label: 'Main menu', hold: 0.35, ...{ pos: HERO.pos, target: HERO.target } },
  { id: 'about', label: 'About me', hold: 0.7, travel: 1.0, ...frame([COTTAGE.x, 16, COTTAGE.z], 20, 30, 17, 9) },
  { id: 'proj-raftis', label: 'Raftis', hold: 0.7, travel: 1.5, ...frame([site('raftis').x, 18, site('raftis').z], 70, 32, 20, 7) },
  { id: 'proj-crdtdb', label: 'CRDTdb', hold: 0.7, travel: 0.8, ...frame([site('crdtdb').x, 16, site('crdtdb').z], 84, 34, 16, 8) },
  { id: 'proj-extrusion', label: 'Extrusion monitor', hold: 0.7, travel: 0.8, ...frame([site('extrusion').x + 5, 13.5, site('extrusion').z], 45, 27, 16, 6) },
  { id: 'proj-vela', label: 'Vela', hold: 0.7, travel: 0.8, ...frame([site('vela').x, 13.5, site('vela').z], 100, 33, 15, 7.5) },
  // low along the trail so the signposts recede toward the portal
  { id: 'experience', label: 'Experience', hold: 0.8, travel: 1.4, pos: [41, 19, -12], target: [60, 13.5, -48] },
  { id: 'contact', label: 'Contact', hold: 0.9, travel: 1.0, ...frame([PORTAL.x, PORTAL.top + 4, PORTAL.z + 0.5], -34, 21, 9, 4.5, 0.5) },
]

// Extra control points between stops so flights curve around the world.
const WAYPOINTS = {
  about: [{ pos: [23, 21.6, 88], target: [13, 14, 60] }],
  'proj-raftis': [
    { pos: [-8, 17, 28], target: [-40, 14, -18] },
    { pos: [-36, 22, -6], target: [-72, 16, -34] },
  ],
  experience: [{ pos: [-6, 17, 12], target: [40, 15, -28] }],
  contact: [{ pos: [60, 24, -36], target: [90, 22, -70] }],
}

const points = []
const targets = []
const stopIndex = {}
for (const stop of STOPS) {
  for (const w of WAYPOINTS[stop.id] || []) {
    points.push(new THREE.Vector3(...w.pos))
    targets.push(new THREE.Vector3(...w.target))
  }
  stopIndex[stop.id] = points.length
  points.push(new THREE.Vector3(...stop.pos))
  targets.push(new THREE.Vector3(...stop.target))
}

export const posCurve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5)
export const targetCurve = new THREE.CatmullRomCurve3(targets, false, 'centripetal', 0.5)
const N = points.length - 1

// Piecewise map from scroll fraction to curve parameter.
const segments = []
{
  let acc = 0
  STOPS.forEach((stop, i) => {
    if (i > 0) {
      segments.push({ type: 'travel', from: stopIndex[STOPS[i - 1].id], to: stopIndex[stop.id], a: acc, b: acc + stop.travel })
      acc += stop.travel
    }
    segments.push({ type: 'hold', id: stop.id, at: stopIndex[stop.id], a: acc, b: acc + stop.hold })
    acc += stop.hold
  })
  for (const s of segments) {
    s.a /= acc
    s.b /= acc
  }
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function sToU(s) {
  const x = Math.min(1, Math.max(0, s))
  for (const seg of segments) {
    if (x <= seg.b) {
      if (seg.type === 'hold') return seg.at / N
      const t = (x - seg.a) / (seg.b - seg.a)
      return (seg.from + (seg.to - seg.from) * ease(t)) / N
    }
  }
  return 1
}

// Scroll fraction at which a stop is centred.
export function stopS(id) {
  const seg = segments.find((s) => s.type === 'hold' && s.id === id)
  if (!seg) return 0
  return id === 'home' ? 0 : (seg.a + seg.b) / 2
}

// Which stop the visitor is at (or arriving at) for a scroll fraction.
export function stopAt(s) {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (seg.type !== 'hold') continue
    const prev = segments[i - 1]
    const next = segments[i + 1]
    const from = prev ? prev.a + (prev.b - prev.a) * 0.72 : 0
    const to = next ? next.a + (next.b - next.a) * 0.28 : 1
    if (s >= from && s <= to) return seg.id
  }
  return null
}

export const STOP_IDS = STOPS.map((s) => s.id)
