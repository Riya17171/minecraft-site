import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useStore, runtime } from '../state/store.js'
import { HERO } from '../world/layout.js'
import Atmosphere from './world/Atmosphere.jsx'
import Terrain from './world/Terrain.jsx'
import Water from './world/Water.jsx'
import Clouds from './world/Clouds.jsx'
import Foliage from './world/Foliage.jsx'
import Character from './world/Character.jsx'
import Lanterns from './world/Lanterns.jsx'
import { RaftisLinks, CableSpool, LocationBeacon, ChimneySmoke } from './world/Props.jsx'
import Signboards from './world/Signboards.jsx'
import Portal from './world/Portal.jsx'
import Particles from './world/Particles.jsx'
import Life from './world/life/Life.jsx'
import SkyLanterns from './world/SkyLanterns.jsx'
import CameraRig from './world/CameraRig.jsx'

function detectQuality() {
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 600
  const cores = navigator.hardwareConcurrency || 8
  return coarse || small || cores <= 4 ? 'low' : 'high'
}

// Tells the loader the first frames are on screen.
function ReadySignal() {
  const { gl, scene, camera } = useThree()
  const frames = useRef(0)
  const setSceneReady = useStore((s) => s.setSceneReady)
  useEffect(() => {
    gl.compile(scene, camera)
  }, [gl, scene, camera])
  useFrame(() => {
    frames.current++
    if (frames.current === 6) setSceneReady()
  })
  return null
}

function Scene({ quality }) {
  return (
    <>
      <Atmosphere quality={quality} />
      <Terrain />
      <Water quality={quality} />
      <Clouds />
      <Foliage />
      <Character />
      <Lanterns />
      <RaftisLinks />
      <CableSpool />
      <LocationBeacon />
      <ChimneySmoke />
      <Portal />
      <Particles />
      <Life quality={quality} />
      <SkyLanterns quality={quality} />
      <Suspense fallback={null}>
        <Signboards />
      </Suspense>
      <CameraRig />
      <EffectComposer
        ref={import.meta.env.DEV ? (c) => (runtime.composer = c) : undefined}
        multisampling={quality === 'low' ? 0 : 4}
        frameBufferType={THREE.HalfFloatType}
      >
        <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.85} radius={0.72} />
        <Vignette offset={0.26} darkness={0.55} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
      <ReadySignal />
    </>
  )
}

export default function MinecraftWorld() {
  const worldReady = useStore((s) => s.worldReady)
  const quality = useMemo(detectQuality, [])
  const maxDpr = quality === 'low' ? 1.25 : Math.min(1.75, window.devicePixelRatio || 1)
  const [dpr, setDpr] = useState(Math.min(maxDpr, quality === 'low' ? 1 : 1.5))

  return (
    <div className="world-canvas" aria-hidden="true">
      <Canvas
        flat
        shadows="percentage"
        dpr={dpr}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ fov: HERO.fov, near: 0.15, far: 1500, position: HERO.pos }}
        onCreated={({ camera }) => camera.lookAt(...HERO.target)}
      >
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
          flipflops={3}
        />
        {worldReady && <Scene quality={quality} />}
      </Canvas>
    </div>
  )
}
