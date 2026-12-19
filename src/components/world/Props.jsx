import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime, useStore, groundAt } from '../../state/store.js'
import { PROJECT_SITES } from '../../world/layout.js'

// --------------------------------------------- Raftis: heartbeat links
export function RaftisLinks() {
  const towers = runtime.world.meta.towers
  const leader = towers.find((t) => t[3]) || towers[0]
  const followers = towers.filter((t) => t !== leader)
  const pulses = useRef()
  const beamMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.35, 1.6, 1.9),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )
  const beams = useMemo(
    () =>
      followers.map((f) => {
        const a = new THREE.Vector3(leader[0], leader[1], leader[2])
        const b = new THREE.Vector3(f[0], f[1], f[2])
        const len = a.distanceTo(b)
        const mid = a.clone().add(b).multiplyScalar(0.5)
        const o = new THREE.Object3D()
        o.position.copy(mid)
        o.lookAt(b)
        return { pos: mid.toArray(), quat: o.quaternion.clone(), len, a, b }
      }),
    [leader, followers],
  )
  const pulseMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.2, 3.6), toneMapped: false }), [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), v: new THREE.Vector3(), s: new THREE.Vector3() }), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const beat = (t * 0.7) % 1 // one heartbeat round every ~1.4 s
    beams.forEach((b, i) => {
      // out to the follower, then the acknowledgement comes back
      const out = beat < 0.5
      const k = out ? beat / 0.5 : (beat - 0.5) / 0.5
      tmp.v.copy(out ? b.a : b.b).lerp(out ? b.b : b.a, THREE.MathUtils.smoothstep(k, 0, 1))
      const sc = out ? 1 : 0.6
      tmp.s.set(sc, sc, sc)
      tmp.m.compose(tmp.v, b.quat, tmp.s)
      pulses.current.setMatrixAt(i, tmp.m)
    })
    pulses.current.instanceMatrix.needsUpdate = true
    beamMat.opacity = 0.16 + 0.1 * Math.sin(t * 4.4)
  })

  return (
    <group>
      {beams.map((b, i) => (
        <mesh key={i} position={b.pos} quaternion={b.quat} material={beamMat}>
          <boxGeometry args={[0.09, 0.09, b.len]} />
        </mesh>
      ))}
      <instancedMesh ref={pulses} args={[null, pulseMat, beams.length]} frustumCulled={false}>
        <boxGeometry args={[0.32, 0.32, 0.32]} />
      </instancedMesh>
    </group>
  )
}

// ---------------------------------------------- Lumen: floating voxel ring
export function FloatingRing() {
  const pos = runtime.world.meta.ring
  const group = useRef()
  const cubes = useMemo(() => {
    const out = []
    const N = 40
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2
      out.push([Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0])
    }
    return out
  }, [])
  const gold = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f2c057',
        metalness: 0.55,
        roughness: 0.3,
        emissive: new THREE.Color('#8a5a12'),
        emissiveIntensity: 0.35,
      }),
    [],
  )
  const gem = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 2.8, 3.2), toneMapped: false }), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    group.current.rotation.y = t * 0.35
    group.current.position.y = pos[1] + Math.sin(t * 0.9) * 0.35
    gold.emissiveIntensity = 0.25 + runtime.night * 0.6
  })
  return (
    <group ref={group} position={pos}>
      {cubes.map((p, i) => (
        <mesh key={i} position={p} material={gold} castShadow>
          <boxGeometry args={[0.55, 0.55, 0.7]} />
        </mesh>
      ))}
      <mesh position={[0, 3.1, 0]} material={gem} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.85, 0.85, 0.85]} />
      </mesh>
    </group>
  )
}

// ---------------------------------- light pillar over the active location
// Only the project sites get a beam; the cottage, trail and portal mark themselves.
const PILLAR_SPOTS = {
  'proj-raftis': { ...siteXZ('raftis'), color: [0.4, 1.4, 1.7] },
  'proj-pramaan': { ...siteXZ('pramaan'), color: [1.6, 1.3, 0.6] },
  'proj-hisaab': { ...siteXZ('hisaab'), color: [1.7, 0.7, 0.4] },
  'proj-lumen': { ...siteXZ('lumen'), color: [1.7, 1.2, 0.45] },
}
function siteXZ(id) {
  const s = PROJECT_SITES.find((p) => p.id === id)
  return { x: s.x, z: s.z }
}

export function LocationBeacon() {
  const activeStop = useStore((s) => s.activeStop)
  const mesh = useRef()
  const state = useRef({ o: 0, spot: null })
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uO: { value: 0 }, uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          varying float vY; varying vec3 vN;
          void main() { vY = uv.y; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uO; uniform float uTime;
          varying float vY; varying vec3 vN;
          void main() {
            // with MSAA, varyings can be extrapolated past the triangle edge;
            // clamp so pow never sees a negative base (NaN would flood the bloom)
            float y = clamp(vY, 0.0, 1.0);
            float edge = pow(clamp(1.0 - abs(vN.z), 0.0, 1.0), 1.5);
            float a = (1.0 - y) * (1.0 - y) * (0.35 + 0.65 * (1.0 - edge)) * uO;
            a *= 0.85 + 0.15 * sin(y * 40.0 - uTime * 3.0);
            gl_FragColor = vec4(uColor, a * 0.32);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  )
  useFrame(({ clock }, dt) => {
    const s = state.current
    const want = PILLAR_SPOTS[activeStop]
    if (want && s.spot !== want && s.o < 0.02) {
      s.spot = want
      const g = groundAt(want.x, want.z)
      mesh.current.position.set(want.x + 0.5, g + 30, want.z + 0.5)
      mat.uniforms.uColor.value.setRGB(...want.color)
    }
    const target = want && s.spot === want ? 1 : 0
    s.o = THREE.MathUtils.damp(s.o, target, 3, dt)
    mat.uniforms.uO.value = s.o
    mat.uniforms.uTime.value = clock.elapsedTime
    mesh.current.visible = s.o > 0.01
  })
  return (
    <mesh ref={mesh} material={mat} visible={false}>
      <cylinderGeometry args={[1.4, 1.9, 60, 4, 1, true]} />
    </mesh>
  )
}


// --------------------------------------------------------- chimney smoke
export function ChimneySmoke() {
  const chimneys = runtime.world.meta.chimneys
  const { geo, mat } = useMemo(() => {
    const PER = 9
    const pos = new Float32Array(chimneys.length * PER * 3)
    const seed = new Float32Array(chimneys.length * PER)
    chimneys.forEach((c, i) => {
      for (let k = 0; k < PER; k++) {
        const j = i * PER + k
        pos[j * 3] = c[0]
        pos[j * 3 + 1] = c[1]
        pos[j * 3 + 2] = c[2]
        seed[j] = k / PER + i * 0.37
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uScale: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime; uniform float uScale;
        varying float vA;
        void main() {
          float k = fract(seed + uTime * 0.09);
          vec3 p = position + vec3(sin(seed * 31.0 + k * 3.0) * 0.6 + k * 2.2, k * 7.0, cos(seed * 17.0) * 0.4);
          vA = (1.0 - k) * smoothstep(0.0, 0.08, k);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (0.5 + k * 1.3) * uScale / -mv.z;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main() { gl_FragColor = vec4(uColor, vA * 0.5); }
      `,
      transparent: true,
      depthWrite: false,
    })
    return { geo: g, mat: m }
  }, [chimneys])
  useFrame(({ clock, size, camera }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uScale.value = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    mat.uniforms.uColor.value.setRGB(0.7, 0.66, 0.74).lerp(new THREE.Color(0.18, 0.22, 0.36), runtime.night)
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}
