import { useLayoutEffect, useMemo, useRef } from 'react'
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

// ------------------------------- Extrusion monitor: cable spool and status lamp
// Cable leaves the extruder head, runs over the bed and winds onto a turning
// drum. The lamp on the dashboard is green, and now and then flicks amber for
// a moment, the way the drift detector raises a warning before a fault.
export function CableSpool() {
  const { die, spool } = runtime.world.meta
  const drum = useRef()
  const marks = useRef()
  const lamp = useRef()
  const parts = useMemo(() => {
    const ground = groundAt(spool[0], spool[2])
    const axle = new THREE.Vector3(spool[0], ground + 1.45, spool[2])
    const flange = []
    const cable = []
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2
      for (const z of [-0.72, 0.72]) flange.push([Math.cos(a) * 1.22, Math.sin(a) * 1.22, z])
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      for (const z of [-0.42, 0, 0.42]) cable.push([Math.cos(a) * 0.82, Math.sin(a) * 0.82, z])
    }
    const from = new THREE.Vector3(die[0] + 0.55, die[1], die[2])
    const to = new THREE.Vector3(axle.x - 0.15, axle.y + 0.98, axle.z)
    const mid = from.clone().add(to).multiplyScalar(0.5)
    const o = new THREE.Object3D()
    o.position.copy(mid)
    o.lookAt(to)
    return { axle, flange, cable, from, to, mid, quat: o.quaternion.clone(), len: from.distanceTo(to), ground }
  }, [die, spool])
  const mats = useMemo(
    () => ({
      wood: new THREE.MeshStandardMaterial({ color: '#8a6440', roughness: 0.85 }),
      dark: new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 0.9 }),
      cable: new THREE.MeshStandardMaterial({ color: '#27303b', roughness: 0.55, metalness: 0.2 }),
      mark: new THREE.MeshStandardMaterial({ color: '#c9d3dd', roughness: 0.5 }),
      lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 0.6), toneMapped: false }),
    }),
    [],
  )
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), v: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1) }), [])

  useLayoutEffect(() => {
    // the drum's cubes never move relative to the drum
    const place = (mesh, list, size) => {
      list.forEach(([x, y, z], i) => {
        tmp.v.set(x, y, z)
        tmp.q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(y, x))
        tmp.s.set(size[0], size[1], size[2])
        tmp.m.compose(tmp.v, tmp.q, tmp.s)
        mesh.setMatrixAt(i, tmp.m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    place(drum.current.children[0], parts.flange, [0.42, 0.46, 0.16])
    place(drum.current.children[1], parts.cable, [0.3, 0.36, 0.44])
  }, [parts, tmp])

  useFrame(({ clock }, dt) => {
    const t = runtime.reducedMotion ? 0 : clock.elapsedTime
    if (!runtime.reducedMotion) drum.current.rotation.z -= dt * 0.55
    // little marks riding the cable toward the drum
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.22 + i / 4) % 1
      tmp.v.copy(parts.from).lerp(parts.to, k)
      tmp.s.set(1, 1, 1)
      tmp.m.compose(tmp.v, parts.quat, tmp.s)
      marks.current.setMatrixAt(i, tmp.m)
    }
    marks.current.instanceMatrix.needsUpdate = true
    const warn = Math.sin(t * 0.37) > 0.93 ? 1 : 0
    mats.lamp.color.setRGB(0.3 + warn * 2.2, 2.2 - warn * 0.9, 0.6 - warn * 0.5)
    lamp.current.scale.setScalar(1 + Math.sin(t * 6) * 0.06 * warn)
  })

  const { axle, ground } = parts
  return (
    <group>
      <group ref={drum} position={axle}>
        <instancedMesh args={[null, mats.wood, parts.flange.length]} castShadow>
          <boxGeometry />
        </instancedMesh>
        <instancedMesh args={[null, mats.cable, parts.cable.length]} castShadow>
          <boxGeometry />
        </instancedMesh>
        <mesh material={mats.dark}>
          <boxGeometry args={[0.5, 0.5, 1.9]} />
        </mesh>
      </group>
      {[-1.05, 1.05].map((z) => (
        <group key={z} position={[axle.x, ground, axle.z + z]}>
          <mesh material={mats.dark} position={[-0.45, 0.72, 0]} rotation={[0, 0, -0.32]} castShadow>
            <boxGeometry args={[0.2, 1.6, 0.2]} />
          </mesh>
          <mesh material={mats.dark} position={[0.45, 0.72, 0]} rotation={[0, 0, 0.32]} castShadow>
            <boxGeometry args={[0.2, 1.6, 0.2]} />
          </mesh>
        </group>
      ))}
      <mesh material={mats.cable} position={parts.mid} quaternion={parts.quat} castShadow>
        <boxGeometry args={[0.13, 0.13, parts.len]} />
      </mesh>
      <instancedMesh ref={marks} args={[null, mats.mark, 4]} frustumCulled={false}>
        <boxGeometry args={[0.17, 0.17, 0.12]} />
      </instancedMesh>
      <mesh ref={lamp} material={mats.lamp} position={[die[0], die[1] + 0.68, die[2] - 2]}>
        <boxGeometry args={[0.26, 0.26, 0.26]} />
      </mesh>
    </group>
  )
}

// ---------------------------------- light pillar over the active location
// Only the project sites get a beam; the cottage, trail and portal mark themselves.
const PILLAR_SPOTS = {
  'proj-raftis': { ...siteXZ('raftis'), color: [0.4, 1.4, 1.7] },
  'proj-crdtdb': { ...siteXZ('crdtdb'), color: [1.6, 1.3, 0.6] },
  'proj-extrusion': { ...siteXZ('extrusion'), color: [1.7, 0.75, 0.35] },
  'proj-vela': { ...siteXZ('vela'), color: [1.7, 0.55, 0.75] },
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
