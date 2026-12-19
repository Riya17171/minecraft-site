import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { runtime } from '../../state/store.js'
import { LAKE, WORLD } from '../../world/layout.js'
import { mulberry32 } from '../../world/noise.js'

// Paper sky lanterns drifting up off the lake. They glow above the bloom
// threshold, so they bleed light into the sky, and the water's mirror picks
// them up for free. One instanced mesh draws them all.

const TAU = Math.PI * 2
const TOP = 58 // they burn out around here, still inside the opening view
const WIND = new THREE.Vector2(0.45, -0.9).normalize() // toward the mountains

function lanternGeometry() {
  // tapered paper body, brighter where the flame sits, with a dark rim on top
  const part = (w, h, d, y, bottom, top) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(0, y, 0)
    g.deleteAttribute('uv')
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const k = (pos.getY(i) - (y - h / 2)) / h
      col[i * 3] = THREE.MathUtils.lerp(bottom[0], top[0], k)
      col[i * 3 + 1] = THREE.MathUtils.lerp(bottom[1], top[1], k)
      col[i * 3 + 2] = THREE.MathUtils.lerp(bottom[2], top[2], k)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }
  return mergeGeometries([
    part(0.44, 0.3, 0.44, 0.15, [1.0, 0.66, 0.3], [0.95, 0.52, 0.2]),
    part(0.54, 0.4, 0.54, 0.5, [0.95, 0.52, 0.2], [0.78, 0.32, 0.12]),
    part(0.58, 0.06, 0.58, 0.73, [0.32, 0.08, 0.04], [0.26, 0.06, 0.03]),
    part(0.18, 0.06, 0.18, -0.02, [1.25, 0.9, 0.5], [1.25, 0.9, 0.5]),
  ])
}

export default function SkyLanterns({ quality }) {
  const count = quality === 'low' ? 80 : 160
  const mesh = useRef()
  const lanterns = useMemo(() => {
    const rnd = mulberry32(2718)
    const out = []
    for (let i = 0; i < count; i++) {
      let x
      let z
      let y0
      if (rnd() < 0.75) {
        // released from the water, all over the lake
        const a = rnd() * TAU
        const r = Math.sqrt(rnd()) * 0.82
        x = LAKE.x + Math.cos(a) * r * LAKE.rx
        z = LAKE.z + Math.sin(a) * r * LAKE.rz
        y0 = WORLD.WATER + 0.5
      } else {
        // a few from the near shore, so some pass close to the camera
        x = -14 + rnd() * 60
        z = 38 + rnd() * 30
        y0 = 13
      }
      out.push({
        x,
        z,
        y0,
        rise: 0.32 + rnd() * 0.34, // blocks per second
        phase: rnd(),
        sway: 0.4 + rnd() * 1.0,
        swaySpeed: 0.25 + rnd() * 0.35,
        o: rnd() * TAU,
        drift: 10 + rnd() * 16,
        scale: 0.85 + rnd() * 0.45,
        flick: rnd() * TAU,
      })
    }
    return out
  }, [count])

  const geometry = useMemo(lanternGeometry, [])
  const material = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: true }), [])
  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(), s: new THREE.Vector3(), c: new THREE.Color() }),
    [],
  )

  useLayoutEffect(() => {
    const m = mesh.current
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    for (let i = 0; i < count; i++) m.setColorAt(i, tmp.c.setRGB(1, 1, 1))
    // they spread over the whole lake and the sky above it
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(LAKE.x, 45, LAKE.z), 120)
  }, [count, tmp])

  useFrame(({ clock }) => {
    const m = mesh.current
    const t = runtime.reducedMotion ? 0 : clock.elapsedTime
    const glow = THREE.MathUtils.lerp(1.7, 2.6, runtime.night)
    for (let i = 0; i < lanterns.length; i++) {
      const L = lanterns[i]
      const span = TOP - L.y0
      const k = (L.phase + (t * L.rise) / span) % 1
      // ease off the water, then a steady climb
      const y = L.y0 + span * k
      const sway = Math.sin(t * L.swaySpeed + L.o) * L.sway
      const x = L.x + WIND.x * L.drift * k + Math.cos(L.o) * sway
      const z = L.z + WIND.y * L.drift * k + Math.sin(L.o) * sway
      // fade in as it lifts off, shrink away as it burns out
      const life = THREE.MathUtils.smoothstep(k, 0, 0.03) * (1 - THREE.MathUtils.smoothstep(k, 0.8, 1))
      tmp.p.set(x, y, z)
      tmp.e.set(Math.sin(t * L.swaySpeed * 1.3 + L.o) * 0.08, t * 0.15 + L.o, Math.cos(t * L.swaySpeed + L.o) * 0.08)
      tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(L.scale * life)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      m.setMatrixAt(i, tmp.m)
      const f = 1 + Math.sin(t * 8.3 + L.flick) * 0.07 + Math.sin(t * 21.7 + L.flick * 2) * 0.04
      m.setColorAt(i, tmp.c.setScalar(glow * f * (0.6 + 0.4 * life)))
    }
    m.instanceMatrix.needsUpdate = true
    m.instanceColor.needsUpdate = true
  })

  return <instancedMesh ref={mesh} args={[geometry, material, count]} />
}
