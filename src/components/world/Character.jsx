import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { CHARACTER } from '../../world/layout.js'
import { runtime } from '../../state/store.js'
import { profile } from '../../data/profile.js'

// A voxel girl sitting on the cliff edge with her back to us, looking out
// over the lake. Built from boxes; she faces -z.

const C = {
  skin: '#e7b48f',
  skinShade: '#d39d79',
  shirt: '#f1eee8',
  shorts: '#2c3552',
  shoe: '#3b2a22',
  hair: '#5a3421',
  hairDark: '#3f2416',
  hairLight: '#7a4a2e',
  pack: '#3b3f3a',
  packLight: '#5a6155',
  strap: '#8a6a48',
}

const mats = {}
function mat(color) {
  if (!mats[color]) mats[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  return mats[color]
}

function Box({ size, pos, color, ...rest }) {
  return (
    <mesh position={pos} material={mat(color)} castShadow receiveShadow {...rest}>
      <boxGeometry args={size} />
    </mesh>
  )
}

export default function Character() {
  const torso = useRef()
  const head = useRef()
  const hairLow = useRef()
  const shinL = useRef()
  const shinR = useRef()
  const armR = useRef()
  const tag = useRef()
  const fill = useRef()

  useFrame(({ clock }) => {
    // lantern spill on her back grows as night falls so she never turns into a silhouette
    if (fill.current) fill.current.intensity = 2.2 + runtime.night * 4.5
    const t = runtime.reducedMotion ? 0 : clock.elapsedTime
    torso.current.scale.y = 1 + Math.sin(t * 1.4) * 0.012
    head.current.rotation.y = Math.sin(t * 0.23) * 0.22 + Math.sin(t * 0.07) * 0.1
    head.current.rotation.x = 0.08 + Math.sin(t * 0.31) * 0.04
    hairLow.current.rotation.x = Math.sin(t * 1.1) * 0.035
    shinL.current.rotation.x = Math.sin(t * 0.9) * 0.14
    shinR.current.rotation.x = Math.sin(t * 0.9 + 1.7) * 0.14
    armR.current.rotation.x = -0.55 + Math.sin(t * 0.5) * 0.03
    if (tag.current) {
      const vis = 1 - THREE.MathUtils.smoothstep(runtime.smooth, 0.005, 0.03)
      tag.current.style.opacity = vis.toFixed(3)
      tag.current.style.transform = `translateY(${Math.sin(t * 1.3) * 2}px)`
    }
  })

  return (
    <group position={[CHARACTER.x, CHARACTER.top, CHARACTER.z]} rotation={[0, Math.PI, 0]} scale={0.95}>
      {/* the model is authored facing +z; rotate so she faces -z */}
      {/* hips and thighs */}
      <Box size={[0.5, 0.22, 0.3]} pos={[0, 0.11, 0]} color={C.shorts} />
      {[-0.125, 0.125].map((x, i) => (
        <group key={x} position={[x, 0.12, 0]}>
          <Box size={[0.24, 0.24, 0.26]} pos={[0, 0, 0.16]} color={C.shorts} />
          <Box size={[0.22, 0.22, 0.32]} pos={[0, 0, 0.44]} color={C.skin} />
          <group ref={i === 0 ? shinL : shinR} position={[0, 0, 0.56]}>
            <Box size={[0.21, 0.5, 0.21]} pos={[0, -0.25, 0]} color={C.skinShade} />
            <Box size={[0.23, 0.12, 0.3]} pos={[0, -0.52, 0.04]} color={C.shoe} />
          </group>
        </group>
      ))}

      {/* torso leaning slightly toward the view */}
      <group ref={torso} position={[0, 0.2, 0]} rotation={[0.14, 0, 0]}>
        <Box size={[0.5, 0.7, 0.27]} pos={[0, 0.35, 0]} color={C.shirt} />
        {/* backpack */}
        <Box size={[0.46, 0.56, 0.26]} pos={[0, 0.34, -0.26]} color={C.pack} />
        <Box size={[0.48, 0.09, 0.28]} pos={[0, 0.63, -0.26]} color={C.packLight} />
        <Box size={[0.34, 0.22, 0.07]} pos={[0, 0.2, -0.42]} color={C.packLight} />
        <Box size={[0.08, 0.12, 0.34]} pos={[-0.16, 0.66, -0.06]} color={C.strap} />
        <Box size={[0.08, 0.12, 0.34]} pos={[0.16, 0.66, -0.06]} color={C.strap} />
        {/* arms resting toward the knees */}
        <group position={[-0.34, 0.64, 0]} rotation={[-0.5, 0, 0.06]}>
          <Box size={[0.2, 0.24, 0.2]} pos={[0, -0.1, 0]} color={C.shirt} />
          <Box size={[0.18, 0.46, 0.18]} pos={[0, -0.42, 0]} color={C.skin} />
        </group>
        <group ref={armR} position={[0.34, 0.64, 0]} rotation={[-0.55, 0, -0.06]}>
          <Box size={[0.2, 0.24, 0.2]} pos={[0, -0.1, 0]} color={C.shirt} />
          <Box size={[0.18, 0.46, 0.18]} pos={[0, -0.42, 0]} color={C.skin} />
        </group>

        {/* head with long hair */}
        <group ref={head} position={[0, 0.72, 0]}>
          <Box size={[0.48, 0.48, 0.48]} pos={[0, 0.24, 0]} color={C.skin} />
          <Box size={[0.52, 0.14, 0.52]} pos={[0, 0.48, -0.01]} color={C.hair} />
          <Box size={[0.52, 0.5, 0.1]} pos={[0, 0.25, -0.24]} color={C.hair} />
          <Box size={[0.07, 0.44, 0.4]} pos={[-0.255, 0.22, -0.04]} color={C.hairDark} />
          <Box size={[0.07, 0.44, 0.4]} pos={[0.255, 0.22, -0.04]} color={C.hairDark} />
          <Box size={[0.52, 0.1, 0.12]} pos={[0, 0.44, 0.22]} color={C.hairLight} />
          {/* lower hair falls over the backpack */}
          <group ref={hairLow} position={[0, 0.06, -0.3]}>
            <Box size={[0.4, 0.5, 0.09]} pos={[0, -0.22, -0.12]} color={C.hair} />
            <Box size={[0.12, 0.6, 0.1]} pos={[-0.11, -0.28, -0.16]} color={C.hairLight} />
            <Box size={[0.1, 0.56, 0.1]} pos={[0.13, -0.26, -0.16]} color={C.hairDark} />
          </group>
        </group>
      </group>

      <pointLight ref={fill} position={[-0.9, 1.6, -2.4]} intensity={2.2} distance={5} decay={1.4} color="#ffd8b0" />
      <Html position={[0, 2.05, 0]} center zIndexRange={[5, 0]} wrapperClass="nametag-wrap">
        <div ref={tag} className="nametag" aria-hidden="true">
          {profile.handle}
        </div>
      </Html>
    </group>
  )
}
