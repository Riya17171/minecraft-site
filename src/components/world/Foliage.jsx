import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { runtime } from '../../state/store.js'

const wind = { uTime: { value: 0 } }

// Adds a gentle sway to any instanced material.
function withWind(material, strength = 0.12) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      /* glsl */ `
        #include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz;
        float sway = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.27) * 0.6 + sin(uTime * 2.7 + ip.x * 0.9) * 0.25;
        transformed.x += sway * ${strength.toFixed(3)} * position.y;
        transformed.z += sway * ${(strength * 0.5).toFixed(3)} * position.y;
      `,
    )
  }
  return material
}

function colored(geo, hex) {
  const col = new THREE.Color(hex)
  const n = geo.attributes.position.count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    arr[i * 3] = col.r
    arr[i * 3 + 1] = col.g
    arr[i * 3 + 2] = col.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return geo
}

function grassGeometry() {
  // two crossed blades, darker at the root
  const a = new THREE.PlaneGeometry(0.7, 0.55, 1, 2)
  a.translate(0, 0.275, 0)
  // four single-sided blades (each crossed plane plus its back) so every
  // visible side keeps an upward normal and lights like the ground
  const b = a.clone().rotateY(Math.PI / 2)
  const c2 = a.clone().rotateY(Math.PI)
  const d2 = a.clone().rotateY(-Math.PI / 2)
  const g = mergeGeometries([a, b, c2, d2])
  const pos = g.attributes.position
  const col = new Float32Array(pos.count * 3)
  const root = new THREE.Color('#4a7a2c')
  const tip = new THREE.Color('#a6cf5e')
  const tmp = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    tmp.lerpColors(root, tip, pos.getY(i) / 0.55)
    col[i * 3] = tmp.r
    col[i * 3 + 1] = tmp.g
    col[i * 3 + 2] = tmp.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  // point the normals up so blades light like the ground they grow from
  const nor = g.attributes.normal
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0)
  return g
}

const FLOWER_COLORS = ['#9d5ee8', '#c79cf2', '#f5cb4b', '#f4f0f8', '#f28a3c', '#ec72ac']

export default function Foliage() {
  const { grass, stems, heads } = useMemo(() => {
    const w = runtime.world
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    const e = new THREE.Euler()
    const tint = new THREE.Color()

    // grass
    const G = w.grass
    const gCount = G.length / 5
    const grassMat = withWind(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      0.16,
    )
    const grassMesh = new THREE.InstancedMesh(grassGeometry(), grassMat, gCount)
    for (let i = 0; i < gCount; i++) {
      const k = i * 5
      p.set(G[k], G[k + 1], G[k + 2])
      e.set(0, G[k + 3], 0)
      q.setFromEuler(e)
      const sc = G[k + 4]
      s.set(sc, sc * (0.8 + ((i * 7) % 5) * 0.08), sc)
      m.compose(p, q, s)
      grassMesh.setMatrixAt(i, m)
      tint.setScalar(0.82 + ((i * 13) % 7) * 0.05)
      grassMesh.setColorAt(i, tint)
    }
    grassMesh.receiveShadow = true

    // flowers: stems + heads share transforms
    const F = w.flowers
    const fCount = F.length / 6
    const stemGeo = colored(new THREE.BoxGeometry(0.07, 0.55, 0.07).translate(0, 0.275, 0), '#3c6d2a')
    const leafGeo = colored(new THREE.BoxGeometry(0.22, 0.05, 0.08).translate(0.08, 0.2, 0), '#4a7f2f')
    const stemMerged = mergeGeometries([stemGeo, leafGeo])
    const headA = new THREE.BoxGeometry(0.26, 0.2, 0.26).translate(0, 0.62, 0)
    const headB = new THREE.BoxGeometry(0.14, 0.1, 0.14).translate(0, 0.76, 0)
    const headGeo = mergeGeometries([headA, headB])
    const stemMesh = new THREE.InstancedMesh(stemMerged, withWind(new THREE.MeshLambertMaterial({ vertexColors: true })), fCount)
    const headMesh = new THREE.InstancedMesh(headGeo, withWind(new THREE.MeshLambertMaterial({ color: '#ffffff' })), fCount)
    const palette = FLOWER_COLORS.map((h) => new THREE.Color(h))
    for (let i = 0; i < fCount; i++) {
      const k = i * 6
      p.set(F[k], F[k + 1], F[k + 2])
      e.set(0, F[k + 3], 0)
      q.setFromEuler(e)
      const sc = F[k + 4]
      s.set(sc, sc, sc)
      m.compose(p, q, s)
      stemMesh.setMatrixAt(i, m)
      headMesh.setMatrixAt(i, m)
      headMesh.setColorAt(i, palette[F[k + 5]] || palette[0])
    }
    stemMesh.receiveShadow = true
    headMesh.receiveShadow = true
    for (const im of [grassMesh, stemMesh, headMesh]) {
      im.computeBoundingSphere()
    }
    return { grass: grassMesh, stems: stemMesh, heads: headMesh }
  }, [])

  useFrame(({ clock }) => {
    wind.uTime.value = runtime.reducedMotion ? 0 : clock.elapsedTime
  })

  return (
    <>
      <primitive object={grass} />
      <primitive object={stems} />
      <primitive object={heads} />
    </>
  )
}
