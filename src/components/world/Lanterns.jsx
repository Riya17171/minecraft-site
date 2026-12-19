import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { runtime } from '../../state/store.js'

// Small iron lanterns with glowing cores. A few of them cast real light
// onto the grass and flowers, strongest at night.
export default function Lanterns() {
  const lanterns = runtime.world.meta.lanterns
  const coreMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a'), toneMapped: false }), [])
  const { frame, core } = useMemo(() => {
    const parts = [
      new THREE.BoxGeometry(0.42, 0.06, 0.42).translate(0, 0.03, 0),
      new THREE.BoxGeometry(0.34, 0.08, 0.34).translate(0, 0.5, 0),
      new THREE.BoxGeometry(0.16, 0.08, 0.16).translate(0, 0.58, 0),
      new THREE.BoxGeometry(0.04, 0.12, 0.04).translate(0, 0.66, 0),
    ]
    for (const [x, z] of [
      [-0.16, -0.16],
      [0.16, -0.16],
      [-0.16, 0.16],
      [0.16, 0.16],
    ]) {
      parts.push(new THREE.BoxGeometry(0.05, 0.42, 0.05).translate(x, 0.26, z))
    }
    const frameGeo = mergeGeometries(parts)
    const frameMesh = new THREE.InstancedMesh(
      frameGeo,
      new THREE.MeshStandardMaterial({ color: '#2a2c33', roughness: 0.6, metalness: 0.4 }),
      lanterns.length,
    )
    const coreMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.36, 0.26).translate(0, 0.25, 0), coreMat, lanterns.length)
    const m = new THREE.Matrix4()
    lanterns.forEach(([x, y, z], i) => {
      m.makeTranslation(x, y, z)
      frameMesh.setMatrixAt(i, m)
      coreMesh.setMatrixAt(i, m)
    })
    frameMesh.castShadow = true
    frameMesh.computeBoundingSphere()
    coreMesh.computeBoundingSphere()
    return { frame: frameMesh, core: coreMesh }
  }, [lanterns, coreMat])

  const lights = useRef([])
  const lit = lanterns.filter((l) => l[3])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const n = runtime.night
    coreMat.color.setRGB(1.0, 0.72, 0.36).multiplyScalar(runtime.glow * 1.25 * (1 + Math.sin(t * 9.1) * 0.04))
    lights.current.forEach((l, i) => {
      if (!l) return
      const f = 1 + Math.sin(t * 7.3 + i) * 0.06 + Math.sin(t * 13.1 + i * 2) * 0.04
      l.intensity = THREE.MathUtils.lerp(2.5, 16, n) * f
    })
  })

  return (
    <>
      <primitive object={frame} />
      <primitive object={core} />
      {lit.map(([x, y, z], i) => (
        <pointLight
          key={i}
          ref={(el) => (lights.current[i] = el)}
          position={[x, y + 0.45, z]}
          color="#ffad5a"
          distance={13}
          decay={1.6}
        />
      ))}
    </>
  )
}
