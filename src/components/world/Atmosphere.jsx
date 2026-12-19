import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '../../state/store.js'
import { DAY, NIGHT, KEY_DAY, KEY_NIGHT, MOON_DIR, SHADOW_CENTER, sunDirection } from '../../world/theme.js'
import { mulberry32 } from '../../world/noise.js'

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const lerp = THREE.MathUtils.lerp

export const sharedSun = new THREE.Vector3()
export const sharedLight = new THREE.Vector3()

export default function Atmosphere({ quality }) {
  const { scene, gl } = useThree()
  const hemi = useRef()
  const key = useRef()
  const fog = useMemo(() => new THREE.FogExp2(DAY.fog.clone(), DAY.fogDensity), [])
  const state = useRef({ lastNight: -1, frame: 0, cssNight: -1 })
  const keyDir = useMemo(() => new THREE.Vector3(), [])

  useLayoutEffect(() => {
    scene.fog = fog
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      scene.fog = null
    }
  }, [scene, gl, fog])

  useEffect(() => {
    const light = key.current
    light.target.position.copy(SHADOW_CENTER)
    scene.add(light.target)
    return () => scene.remove(light.target)
  }, [scene])

  useFrame(() => {
    const drift = smooth(0.42, 1, runtime.smooth) * 0.5
    const night = drift + (1 - drift) * runtime.nightToggle
    runtime.night = night
    runtime.glow = lerp(1.6, 3.4, night)
    sunDirection(sharedSun, drift * 2)

    fog.color.lerpColors(DAY.fog, NIGHT.fog, night)
    fog.density = lerp(DAY.fogDensity, NIGHT.fogDensity, night)

    const h = hemi.current
    h.color.lerpColors(DAY.hemiSky, NIGHT.hemiSky, night)
    h.groundColor.lerpColors(DAY.hemiGround, NIGHT.hemiGround, night)
    h.intensity = lerp(DAY.hemiI, NIGHT.hemiI, night)

    const k = key.current
    keyDir.copy(KEY_DAY).lerp(KEY_NIGHT, smooth(0.3, 0.7, night)).normalize()
    sharedLight.copy(keyDir)
    k.position.copy(SHADOW_CENTER).addScaledVector(keyDir, 260)
    k.color.lerpColors(DAY.key, NIGHT.key, night)
    // dip the key light through the middle of the transition so the
    // swing in shadow direction is not noticeable
    const dip = 1 - 0.55 * Math.sin(Math.PI * smooth(0.25, 0.75, night))
    k.intensity = lerp(DAY.keyI, NIGHT.keyI, night) * dip

    const s = state.current
    s.frame++
    if (Math.abs(night - s.lastNight) > 0.003 || s.frame % 15 === 0) {
      gl.shadowMap.needsUpdate = true
      s.lastNight = night
    }
    if (Math.abs(night - s.cssNight) > 0.01) {
      s.cssNight = night
      document.documentElement.style.setProperty('--night', night.toFixed(3))
    }
  })

  const size = quality === 'low' ? 2048 : 4096
  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={key}
        castShadow
        shadow-mapSize={[size, size]}
        shadow-camera-left={-135}
        shadow-camera-right={135}
        shadow-camera-top={135}
        shadow-camera-bottom={-135}
        shadow-camera-near={20}
        shadow-camera-far={560}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />
      <Sky />
      <SunAndMoon />
      <Stars />
    </>
  )
}

// ------------------------------------------------------------------ sky

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`
const skyFragment = /* glsl */ `
  uniform vec3 dTop; uniform vec3 dMid; uniform vec3 dHor; uniform vec3 dWarm; uniform vec3 dGlow;
  uniform vec3 nTop; uniform vec3 nMid; uniform vec3 nHor; uniform vec3 nGlow;
  uniform vec3 sunDir; uniform vec3 moonDir; uniform float uNight;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    float hh = max(h, 0.0);
    vec3 day = mix(dHor, dMid, smoothstep(0.0, 0.16, hh));
    day = mix(day, dTop, smoothstep(0.14, 0.55, hh));
    vec2 sxz = normalize(sunDir.xz);
    float az = max(dot(normalize(d.xz + 1e-5), sxz), 0.0);
    float band = (1.0 - smoothstep(0.0, 0.34, hh)) * pow(az, 2.5);
    day = mix(day, dWarm, band * 0.9);
    float s = max(dot(d, sunDir), 0.0);
    day += dGlow * (pow(s, 10.0) * 0.45 + pow(s, 90.0) * 1.1);

    vec3 night = mix(nHor, nMid, smoothstep(0.0, 0.26, hh));
    night = mix(night, nTop, smoothstep(0.22, 0.82, hh));
    float m = max(dot(d, moonDir), 0.0);
    night += nGlow * (pow(m, 12.0) * 0.55 + pow(m, 160.0) * 0.9);

    vec3 col = mix(day, night, uNight);
    col = mix(col, col * 0.7, smoothstep(0.0, -0.3, h));
    col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
  }
`

function Sky() {
  const mesh = useRef()
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          dTop: { value: DAY.skyTop },
          dMid: { value: DAY.skyMid },
          dHor: { value: DAY.skyHorizon },
          dWarm: { value: DAY.skyWarm },
          dGlow: { value: DAY.sunGlow },
          nTop: { value: NIGHT.skyTop },
          nMid: { value: NIGHT.skyMid },
          nHor: { value: NIGHT.skyHorizon },
          nGlow: { value: NIGHT.sunGlow },
          sunDir: { value: sharedSun },
          moonDir: { value: MOON_DIR },
          uNight: { value: 0 },
        },
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  )
  useFrame(({ camera }) => {
    mesh.current.position.copy(camera.position)
    mat.uniforms.uNight.value = runtime.night
  })
  return (
    <mesh ref={mesh} material={mat} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1000, 48, 24]} />
    </mesh>
  )
}

// -------------------------------------------------------- sun and moon

function glowTexture() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function moonTexture() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 16
  const g = cv.getContext('2d')
  g.fillStyle = '#f2f5ff'
  g.fillRect(0, 0, 16, 16)
  const r = mulberry32(4)
  const blots = ['#c3d1f2', '#b2c3ec', '#d5def6']
  for (let i = 0; i < 9; i++) {
    g.fillStyle = blots[i % 3]
    const w = 1 + Math.floor(r() * 4)
    const h = 1 + Math.floor(r() * 3)
    g.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), w, h)
  }
  const t = new THREE.CanvasTexture(cv)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function SunAndMoon() {
  const sun = useRef()
  const sunGlow = useRef()
  const moon = useRef()
  const moonGlow = useRef()
  const tex = useMemo(() => ({ glow: glowTexture(), moon: moonTexture() }), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }) => {
    const n = runtime.night
    tmp.copy(camera.position).addScaledVector(sharedSun, 850)
    sun.current.position.copy(tmp)
    sun.current.quaternion.copy(camera.quaternion)
    sunGlow.current.position.copy(camera.position).addScaledVector(sharedSun, 840)
    sun.current.material.opacity = 1 - THREE.MathUtils.smoothstep(n, 0.25, 0.7)
    sunGlow.current.material.opacity = (1 - THREE.MathUtils.smoothstep(n, 0.1, 0.6)) * 0.85

    moon.current.position.copy(camera.position).addScaledVector(MOON_DIR, 850)
    moon.current.quaternion.copy(camera.quaternion)
    moonGlow.current.position.copy(camera.position).addScaledVector(MOON_DIR, 840)
    const mo = THREE.MathUtils.smoothstep(n, 0.45, 0.9)
    moon.current.material.opacity = mo
    moonGlow.current.material.opacity = mo * 0.7
    moon.current.visible = mo > 0.001
    moonGlow.current.visible = mo > 0.001
  })

  return (
    <>
      <mesh ref={sun} renderOrder={-9} frustumCulled={false}>
        <planeGeometry args={[46, 46]} />
        <meshBasicMaterial color={[9, 7.2, 5]} toneMapped={false} fog={false} transparent depthWrite={false} />
      </mesh>
      <sprite ref={sunGlow} scale={[360, 360, 1]} renderOrder={-9} frustumCulled={false}>
        <spriteMaterial map={tex.glow} color={[1.5, 0.85, 0.45]} blending={THREE.AdditiveBlending} transparent depthWrite={false} fog={false} toneMapped={false} />
      </sprite>
      <mesh ref={moon} renderOrder={-9} frustumCulled={false}>
        <planeGeometry args={[50, 50]} />
        <meshBasicMaterial map={tex.moon} color={[1.35, 1.42, 1.6]} toneMapped={false} fog={false} transparent depthWrite={false} />
      </mesh>
      <sprite ref={moonGlow} scale={[420, 420, 1]} renderOrder={-9} frustumCulled={false}>
        <spriteMaterial map={tex.glow} color={[0.45, 0.65, 1.6]} blending={THREE.AdditiveBlending} transparent depthWrite={false} fog={false} toneMapped={false} />
      </sprite>
    </>
  )
}

// ---------------------------------------------------------------- stars

function Stars() {
  const pts = useRef()
  const { geo, mat } = useMemo(() => {
    const r = mulberry32(12)
    const N = 1800
    const pos = new Float32Array(N * 3)
    const size = new Float32Array(N)
    const phase = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      let x, y, z
      do {
        x = r() * 2 - 1
        y = r()
        z = r() * 2 - 1
      } while (x * x + y * y + z * z > 1 || y < 0.05)
      const l = Math.hypot(x, y, z)
      pos[i * 3] = (x / l) * 900
      pos[i * 3 + 1] = (y / l) * 900
      pos[i * 3 + 2] = (z / l) * 900
      size[i] = r() < 0.08 ? 3 : r() < 0.4 ? 2 : 1.4
      phase[i] = r() * 6.28
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('size', new THREE.BufferAttribute(size, 1))
    g.setAttribute('phase', new THREE.BufferAttribute(phase, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uDpr: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float size; attribute float phase;
        uniform float uTime; uniform float uDpr;
        varying float vTw;
        void main() {
          vTw = 0.65 + 0.35 * sin(uTime * (1.2 + phase * 0.3) + phase * 7.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size * uDpr;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; varying float vTw;
        void main() { gl_FragColor = vec4(vec3(1.6, 1.7, 2.0) * vTw, uOpacity * vTw); }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
    return { geo: g, mat: m }
  }, [])
  useFrame(({ camera, clock, gl }) => {
    pts.current.position.copy(camera.position)
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uDpr.value = gl.getPixelRatio()
    mat.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(runtime.night, 0.35, 0.95)
    pts.current.visible = mat.uniforms.uOpacity.value > 0.001
  })
  return <points ref={pts} geometry={geo} material={mat} frustumCulled={false} renderOrder={-8} />
}
