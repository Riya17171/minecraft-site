import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { runtime } from '../../state/store.js'
import { profile } from '../../data/profile.js'
import { STOPS } from '../../world/journey.js'

const wood = new THREE.MeshStandardMaterial({ color: '#a87a49', roughness: 0.9 })
const post = new THREE.MeshStandardMaterial({ color: '#5b3d26', roughness: 0.9 })
const ink = new THREE.MeshStandardMaterial({ color: '#2a170c', roughness: 1 })

// Wooden signs along the trail, one per experience entry, turned to face
// the camera's viewpoint over the lake.
export default function Signboards() {
  const view = STOPS.find((s) => s.id === 'experience').pos
  const signs = useMemo(
    () =>
      runtime.world.meta.signs.map(([x, top, z], i) => ({
        x,
        top,
        z,
        rot: Math.atan2(view[0] - x, view[2] - z),
        entry: profile.experience[i],
      })),
    [view],
  )
  return (
    <group>
      {signs.map(
        (s, i) =>
          s.entry && (
            <group key={i} position={[s.x, s.top, s.z]} rotation={[0, s.rot, 0]} scale={1.35}>
              <mesh material={post} position={[-1.05, 1.0, -0.17]} castShadow>
                <boxGeometry args={[0.18, 2.0, 0.18]} />
              </mesh>
              <mesh material={post} position={[1.05, 1.0, -0.17]} castShadow>
                <boxGeometry args={[0.18, 2.0, 0.18]} />
              </mesh>
              <mesh material={wood} position={[0, 1.55, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.7, 1.25, 0.14]} />
              </mesh>
              <Text
                position={[0, 1.72, 0.085]}
                font={`${import.meta.env.BASE_URL}fonts/Monocraft-Bold.ttf`}
                fontSize={0.3}
                maxWidth={2.4}
                anchorX="center"
                anchorY="middle"
                material={ink}
              >
                {s.entry.sign}
              </Text>
              <Text
                position={[0, 1.3, 0.085]}
                font={`${import.meta.env.BASE_URL}fonts/Monocraft.ttf`}
                fontSize={0.17}
                maxWidth={2.4}
                anchorX="center"
                anchorY="middle"
                material={ink}
              >
                {s.entry.when}
              </Text>
            </group>
          ),
      )}
    </group>
  )
}
