import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '../../state/store.js'

function makeGeometry(part) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(part.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(part.normal, 3, true))
  g.setAttribute('color', new THREE.BufferAttribute(part.color, 3, true))
  g.setIndex(new THREE.BufferAttribute(part.index, 1))
  g.computeBoundingSphere()
  return g
}

export const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })

export default function Terrain() {
  const solidMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }),
    [],
  )
  const chunks = useMemo(() => {
    return runtime.world.chunks.map((c) => ({
      key: `${c.x}:${c.z}`,
      x: c.x,
      z: c.z,
      solid: c.solid ? makeGeometry(c.solid) : null,
      glow: c.glow ? makeGeometry(c.glow) : null,
    }))
  }, [])

  useEffect(
    () => () => {
      for (const c of chunks) {
        c.solid?.dispose()
        c.glow?.dispose()
      }
    },
    [chunks],
  )

  useFrame(({ clock }) => {
    // windows and lanterns breathe a little and burn brighter at night
    const flicker = 1 + Math.sin(clock.elapsedTime * 3.1) * 0.03 + Math.sin(clock.elapsedTime * 7.3) * 0.02
    glowMaterial.color.setScalar(runtime.glow * flicker)
  })

  return (
    <group>
      {chunks.map((c) => (
        <group key={c.key} position={[c.x, 0, c.z]}>
          {c.solid && <mesh geometry={c.solid} material={solidMaterial} castShadow receiveShadow />}
          {c.glow && <mesh geometry={c.glow} material={glowMaterial} />}
        </group>
      ))}
    </group>
  )
}
