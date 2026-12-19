import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime, groundAt } from '../../state/store.js'
import { mulberry32 } from '../../world/noise.js'
import { CHARACTER, COTTAGE, PROJECT_SITES, TRAIL, PORTAL } from '../../world/layout.js'

// Fireflies at night, drifting petals by day. One shader, two settings.
function makeField(count, seed, areas, yMin, yMax) {
  const r = mulberry32(seed)
  const pos = new Float32Array(count * 3)
  const ph = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const a = areas[Math.floor(r() * areas.length)]
    const ang = r() * Math.PI * 2
    const rad = Math.sqrt(r()) * a.r
    const x = a.x + Math.cos(ang) * rad
    const z = a.z + Math.sin(ang) * rad
    const g = Math.max(groundAt(x, z), 10)
    pos[i * 3] = x
    pos[i * 3 + 1] = g + yMin + r() * (yMax - yMin)
    pos[i * 3 + 2] = z
    ph[i] = r() * 100
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('phase', new THREE.BufferAttribute(ph, 1))
  return geo
}

const vertex = /* glsl */ `
  attribute float phase;
  uniform float uTime; uniform float uScale; uniform float uSize; uniform float uDrift; uniform float uBlink;
  varying float vA;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.31 + phase) * 1.2 + uDrift * mod(uTime * 0.6 + phase * 3.0, 14.0);
    p.y += sin(uTime * 0.53 + phase * 1.7) * 0.5 - uDrift * mod(uTime * 0.12 + phase, 3.0);
    p.z += cos(uTime * 0.27 + phase * 2.3) * 1.2;
    float b = 0.5 + 0.5 * sin(uTime * 2.2 + phase * 5.0);
    vA = mix(1.0, smoothstep(0.35, 1.0, b), uBlink);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uSize * uScale / -mv.z, 1.5, 6.0);
  }
`
const fragment = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity;
  varying float vA;
  void main() { gl_FragColor = vec4(uColor, vA * uOpacity); }
`

export default function Particles() {
  const { flies, petals } = useMemo(() => {
    const areas = [
      { x: CHARACTER.x, z: CHARACTER.z - 14, r: 26 },
      { x: COTTAGE.x, z: COTTAGE.z, r: 18 },
      { x: 0, z: 44, r: 30 },
      ...PROJECT_SITES.map((s) => ({ x: s.x + 8, z: s.z, r: 14 })),
      { x: TRAIL.pts[2][0], z: TRAIL.pts[2][1], r: 20 },
      { x: PORTAL.x, z: PORTAL.z + 4, r: 10 },
    ]
    const mk = (geo, color, size, drift, blink, additive) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uScale: { value: 1 },
          uSize: { value: size },
          uDrift: { value: drift },
          uBlink: { value: blink },
          uColor: { value: new THREE.Color(...color) },
          uOpacity: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: false,
      })
      const pts = new THREE.Points(geo, mat)
      pts.frustumCulled = false
      return pts
    }
    return {
      flies: mk(makeField(320, 3, areas, 0.4, 3.2), [2.4, 2.1, 0.7], 0.11, 0, 1, true),
      petals: mk(makeField(240, 9, areas.slice(0, 3), 0.6, 4.5), [1.0, 0.86, 0.94], 0.09, 1, 0, false),
    }
  }, [])

  useFrame(({ clock, size, camera }) => {
    const scale = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    const t = runtime.reducedMotion ? 0 : clock.elapsedTime
    const n = runtime.night
    for (const p of [flies, petals]) {
      p.material.uniforms.uTime.value = t
      p.material.uniforms.uScale.value = scale
    }
    flies.material.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(n, 0.35, 0.9)
    petals.material.uniforms.uOpacity.value = (1 - THREE.MathUtils.smoothstep(n, 0.1, 0.6)) * 0.75
    flies.visible = flies.material.uniforms.uOpacity.value > 0.01
    petals.visible = petals.material.uniforms.uOpacity.value > 0.01
  })

  return (
    <>
      <primitive object={flies} />
      <primitive object={petals} />
    </>
  )
}
