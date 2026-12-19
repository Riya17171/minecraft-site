import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { runtime } from '../../state/store.js'

// The contact portal: a pixelated swirl of teal and gold inside a stone
// frame. Hover makes it stir; clicking it opens the message form.
export default function Portal() {
  const p = runtime.world.meta.portal
  const light = useRef()
  const hover = useRef(0)
  const surge = useRef({ v: 0 })

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uBoost: { value: 0 }, uNight: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uBoost; uniform float uNight;
          varying vec2 vUv;
          void main() {
            vec2 grid = vec2(32.0, 48.0);
            vec2 uv = (floor(vUv * grid) + 0.5) / grid;
            vec2 p = uv - 0.5;
            p.y *= 1.5;
            float r = length(p);
            float a = atan(p.y, p.x);
            float t = uTime * (1.0 + uBoost * 1.5);
            float s1 = sin(a * 3.0 + r * 15.0 - t * 2.1) * 0.5 + 0.5;
            float s2 = sin(a * 5.0 - r * 22.0 + t * 1.5) * 0.5 + 0.5;
            vec3 teal = vec3(0.18, 0.95, 0.85);
            vec3 deep = vec3(0.12, 0.28, 0.75);
            vec3 gold = vec3(1.0, 0.78, 0.38);
            vec3 col = mix(deep, teal, smoothstep(0.25, 0.75, s1));
            col = mix(col, gold, pow(clamp(s2, 0.0, 1.0), 5.0) * 0.7);
            float core = smoothstep(0.65, 0.0, r);
            float level = floor((1.0 + core * 1.6) * 6.0) / 6.0;
            col *= level * (0.62 + uBoost * 1.2 + uNight * 0.25);
            gl_FragColor = vec4(col, 0.94);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  )

  // drifting motes pulled toward the portal
  const motes = useMemo(() => {
    const N = 70
    const seed = new Float32Array(N)
    const pos = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) seed[i] = i / N
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uBoost: { value: 0 }, uW: { value: p.w }, uH: { value: p.h } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime; uniform float uScale; uniform float uBoost; uniform float uW; uniform float uH;
        varying float vA;
        void main() {
          float k = fract(seed * 7.13 + uTime * (0.12 + uBoost * 0.2));
          float ang = seed * 40.0 + uTime * 0.6;
          float rad = (1.0 - k) * (uW * 0.9);
          vec3 p = vec3(cos(ang) * rad, (fract(seed * 3.7) - 0.5) * uH * 1.1 + sin(uTime + seed * 9.0) * 0.3, 0.4 + (1.0 - k) * 2.2 * sin(seed * 13.0));
          vA = smoothstep(0.0, 0.2, k) * (1.0 - smoothstep(0.85, 1.0, k));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.5, 0.14 * uScale / -mv.z);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() { gl_FragColor = vec4(0.6, 2.2, 2.0, vA); }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    return { g, m }
  }, [p])

  useEffect(() => {
    const onSurge = () => {
      gsap.killTweensOf(surge.current)
      gsap.fromTo(surge.current, { v: 1 }, { v: 0, duration: 2.4, ease: 'power2.out' })
    }
    window.addEventListener('portal-surge', onSurge)
    return () => window.removeEventListener('portal-surge', onSurge)
  }, [])

  useFrame(({ clock, size, camera }, dt) => {
    const t = clock.elapsedTime
    runtime.portalBoost = THREE.MathUtils.damp(runtime.portalBoost, hover.current * 0.5, 4, dt)
    const boost = Math.max(runtime.portalBoost, surge.current.v)
    mat.uniforms.uTime.value = t
    mat.uniforms.uBoost.value = boost
    mat.uniforms.uNight.value = runtime.night
    motes.m.uniforms.uTime.value = t
    motes.m.uniforms.uBoost.value = boost
    motes.m.uniforms.uScale.value = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    light.current.intensity = THREE.MathUtils.lerp(6, 18, runtime.night) * (1 + boost * 1.5) * (1 + Math.sin(t * 2.3) * 0.05)
  })

  return (
    <group position={[p.x, p.y, p.z]}>
      <mesh
        material={mat}
        onPointerOver={(e) => {
          e.stopPropagation()
          hover.current = 1
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          hover.current = 0
          document.body.style.cursor = ''
        }}
        onClick={(e) => {
          e.stopPropagation()
          window.dispatchEvent(new CustomEvent('portal-activate'))
        }}
      >
        <planeGeometry args={[p.w, p.h]} />
      </mesh>
      <points geometry={motes.g} material={motes.m} frustumCulled={false} />
      <pointLight ref={light} position={[0, -0.5, 2.2]} color="#46e6d2" distance={20} decay={1.5} />
    </group>
  )
}
