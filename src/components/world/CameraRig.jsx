import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime, groundAt } from '../../state/store.js'
import { posCurve, targetCurve, sToU } from '../../world/journey.js'
import { HERO } from '../../world/layout.js'

// Moves the camera along the journey spline from the smoothed scroll value,
// with a slow idle drift and mouse parallax on the main menu.
export default function CameraRig() {
  const { camera, size, scene, gl } = useThree()
  if (import.meta.env.DEV) Object.assign(runtime, { scene, gl, camera })
  const v = useMemo(
    () => ({ pos: new THREE.Vector3(), tgt: new THREE.Vector3(), right: new THREE.Vector3(), fwd: new THREE.Vector3(), off: new THREE.Vector3() }),
    [],
  )
  const ptr = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const onMove = (e) => {
      runtime.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      runtime.pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05)
    runtime.smooth = runtime.reducedMotion ? runtime.scroll : THREE.MathUtils.damp(runtime.smooth, runtime.scroll, 3.4, d)
    const u = sToU(runtime.smooth)
    posCurve.getPoint(u, v.pos)
    targetCurve.getPoint(u, v.tgt)

    // narrow screens: step back and widen so the girl and the title both fit
    const aspect = size.width / size.height
    const narrow = THREE.MathUtils.clamp((1.25 - aspect) / 0.8, 0, 1)
    const heroW = 1 - THREE.MathUtils.smoothstep(runtime.smooth, 0, 0.05)
    camera.fov = THREE.MathUtils.lerp(HERO.fov, 62, narrow)

    v.fwd.subVectors(v.tgt, v.pos).setY(0).normalize()
    v.right.set(-v.fwd.z, 0, v.fwd.x)
    if (narrow > 0) {
      v.pos.addScaledVector(v.right, 1.7 * narrow * heroW)
      v.pos.addScaledVector(v.fwd, -2.6 * narrow * heroW)
      v.pos.y += 0.5 * narrow * heroW
      v.tgt.addScaledVector(v.right, 4 * narrow * heroW)
      // stops are framed with the subject pushed right for a side panel; on
      // phones the panel is a bottom sheet covering the lower half, so step
      // back (a portrait screen sees much less sideways), centre the subject
      // and lift it into the strip of world above the sheet
      const away = narrow * (1 - heroW)
      v.off.subVectors(v.pos, v.tgt).multiplyScalar(1 + 0.4 * away)
      v.pos.addVectors(v.tgt, v.off)
      const dist = v.off.length()
      v.tgt.addScaledVector(v.right, 0.2 * dist * away)
      v.tgt.y -= 0.3 * dist * away
    }

    // idle drift and pointer parallax
    const p = ptr.current
    const k = runtime.reducedMotion ? 0 : 1
    p.x = THREE.MathUtils.damp(p.x, runtime.pointer.x * k, 2.2, d)
    p.y = THREE.MathUtils.damp(p.y, runtime.pointer.y * k, 2.2, d)
    const t = clock.elapsedTime * k
    const drift = 0.35 + 0.65 * heroW
    v.pos.addScaledVector(v.right, (Math.sin(t * 0.11) * 0.3 + p.x * 0.45) * drift)
    v.pos.y += (Math.sin(t * 0.15) * 0.12 - p.y * 0.22) * drift
    v.tgt.addScaledVector(v.right, p.x * 1.4 * drift)

    // never dip into the ground
    const g = Math.max(
      groundAt(v.pos.x, v.pos.z),
      groundAt(v.pos.x + 1, v.pos.z),
      groundAt(v.pos.x - 1, v.pos.z),
      groundAt(v.pos.x, v.pos.z + 1),
      groundAt(v.pos.x, v.pos.z - 1),
    )
    if (v.pos.y < g + 1.8) v.pos.y = g + 1.8

    if (import.meta.env.DEV && runtime.debugCam) {
      v.pos.set(...runtime.debugCam.pos)
      v.tgt.set(...runtime.debugCam.target)
      if (runtime.debugCam.fov) camera.fov = runtime.debugCam.fov
    }
    camera.position.copy(v.pos)
    camera.lookAt(v.tgt)
    camera.updateProjectionMatrix()
  })

  return null
}
