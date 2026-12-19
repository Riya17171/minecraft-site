import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '../../state/store.js'
import { mulberry32 } from '../../world/noise.js'
import { DAY, NIGHT } from '../../world/theme.js'
import { sharedSun } from './Atmosphere.jsx'

const CELL = 8
const SPAN = 760 // wrap width

export default function Clouds() {
  const { mesh, mat } = useMemo(() => {
    const r = mulberry32(31)
    const cells = []
    for (let k = 0; k < 30; k++) {
      const cx = -SPAN / 2 + r() * SPAN
      const cz = -470 + r() * 470
      const cy = 100 + r() * 34
      const n = 4 + Math.floor(r() * 12)
      const taken = new Set()
      let x = 0
      let z = 0
      for (let i = 0; i < n; i++) {
        const key = `${x},${z}`
        if (!taken.has(key)) {
          taken.add(key)
          cells.push([cx + x * CELL, cy, cz + z * CELL])
          if (r() < 0.25) cells.push([cx + x * CELL, cy + 3.2, cz + z * CELL])
        }
        const d = Math.floor(r() * 4)
        if (d === 0) x++
        else if (d === 1) x--
        else if (d === 2) z++
        else z--
      }
    }
    const geo = new THREE.BoxGeometry(CELL, 3.2, CELL)
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uLit: { value: new THREE.Color() },
        uShade: { value: new THREE.Color() },
        uSun: { value: sharedSun },
        uWarm: { value: new THREE.Color('#ffb36b') },
        uNight: { value: 0 },
        uHorizon: { value: new THREE.Color() },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vec4 c = instanceMatrix[3];
          float shift = mod(c.x + uTime * 1.6 + ${SPAN / 2}.0, ${SPAN}.0) - ${SPAN / 2}.0 - c.x;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          wp.x += shift;
          vN = normal;
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uSun; uniform vec3 uWarm; uniform vec3 uHorizon;
        uniform float uNight;
        varying vec3 vN; varying vec3 vW;
        void main() {
          float top = step(0.5, vN.y);
          float bottom = step(0.5, -vN.y);
          vec3 col = mix(uShade, uLit, 0.55 + 0.45 * top - 0.35 * bottom);
          vec3 dir = normalize(vW - cameraPosition);
          float toward = pow(max(dot(dir, uSun), 0.0), 6.0) * (1.0 - uNight);
          col = mix(col, uWarm * 1.4, toward * 0.7);
          float dist = length(vW.xz - cameraPosition.xz);
          col = mix(col, uHorizon, smoothstep(260.0, 640.0, dist) * 0.65);
          gl_FragColor = vec4(col, 0.94);
        }
      `,
      transparent: true,
      fog: false,
    })
    const im = new THREE.InstancedMesh(geo, m, cells.length)
    const mtx = new THREE.Matrix4()
    cells.forEach((p, i) => {
      mtx.makeTranslation(p[0], p[1], p[2])
      im.setMatrixAt(i, mtx)
    })
    im.frustumCulled = false
    return { mesh: im, mat: m }
  }, [])

  useFrame(({ clock }) => {
    const n = runtime.night
    const u = mat.uniforms
    u.uTime.value = runtime.reducedMotion ? 0 : clock.elapsedTime
    u.uNight.value = n
    u.uLit.value.lerpColors(DAY.cloudLit, NIGHT.cloudLit, n)
    u.uShade.value.lerpColors(DAY.cloudShade, NIGHT.cloudShade, n)
    u.uHorizon.value.lerpColors(DAY.skyHorizon, NIGHT.skyHorizon, n)
  })

  return <primitive object={mesh} />
}
