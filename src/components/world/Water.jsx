import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { runtime } from '../../state/store.js'
import { WORLD } from '../../world/layout.js'
import { DAY, NIGHT, MOON_DIR } from '../../world/theme.js'
import { sharedLight, sharedSun } from './Atmosphere.jsx'

const WaterShader = {
  name: 'VoxelWater',
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uDeep: { value: new THREE.Color() },
      uGlint: { value: new THREE.Color() },
      uLight: { value: new THREE.Vector3(0, 1, 0) },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uMoon: { value: new THREE.Vector3(0, 1, 0) },
    },
  ]),
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    #include <common>
    #include <fog_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uNight;
    uniform vec3 uDeep;
    uniform vec3 uGlint;
    uniform vec3 uLight;
    uniform vec3 uSun;
    uniform vec3 uMoon;
    varying vec4 vUv;
    varying vec3 vWorld;
    #include <common>
    #include <fog_pars_fragment>
    // a glitter path: rippled water catches a low light along the line
    // running from the viewer toward the light's azimuth
    float lane(vec3 toP, vec3 L) {
      vec2 l = normalize(L.xz);
      float a = max(dot(toP.xz, l), 0.0);
      return pow(a, 700.0);
    }
    float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      // ripples quantised to quarter blocks so the water reads as voxels
      vec2 q = floor(vWorld.xz * 4.0) / 4.0;
      float w1 = sin(q.x * 0.9 + uTime * 1.25) * cos(q.y * 0.75 - uTime * 0.95);
      float w2 = sin((q.x + q.y) * 0.42 - uTime * 0.7) + 0.5 * sin(q.y * 1.7 + uTime * 1.9);
      vec4 uv = vUv;
      uv.xy += vec2(w1, w2) * uv.w * 0.006;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;

      vec3 V = normalize(cameraPosition - vWorld);
      float fres = 0.32 + 0.68 * pow(1.0 - clamp(V.y, 0.0, 1.0), 2.5);
      vec3 col = mix(uDeep, refl, fres);
      // sunset grade: day reflections lean golden
      col = mix(col, col * vec3(1.22, 1.02, 0.74), (1.0 - uNight) * 0.75);

      // sparkles riding on the bright lanes of the reflection
      float lum = dot(refl, vec3(0.299, 0.587, 0.114));
      float sp = step(0.94, hash2(floor(vWorld.xz * 3.0) + floor(uTime * 3.0)));
      col += refl * sp * smoothstep(0.35, 1.2, lum) * 1.6;
      vec3 H = normalize(normalize(uLight) + V);
      col += uGlint * pow(max(H.y, 0.0), 220.0) * sp * 3.0;

      vec3 toP = vWorld - cameraPosition;
      toP.y = 0.0;
      toP = normalize(toP);
      float crest = smoothstep(0.15, 0.95, 0.5 + 0.5 * w1 * w2);
      float flick = step(0.55, hash2(floor(vWorld.xz * 2.0) + floor(uTime * 2.0)));
      float path = lane(toP, uMoon) * uNight + lane(toP, uSun) * (1.0 - uNight) * 0.7;
      col += uGlint * path * (0.25 + crest * 1.1 + flick * crest * 1.6);

      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }
  `,
}

export default function Water({ quality }) {
  const { size, gl } = useThree()
  const scale = quality === 'low' ? 0.3 : 0.5
  const reflector = useMemo(() => {
    const geo = new THREE.PlaneGeometry(WORLD.W, WORLD.D)
    const r = new Reflector(geo, {
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.002,
      shader: WaterShader,
    })
    r.material.fog = true
    r.rotation.x = -Math.PI / 2
    r.position.set(WORLD.X0 + WORLD.W / 2, WORLD.WATER, WORLD.Z0 + WORLD.D / 2)
    r.receiveShadow = false
    return r
  }, [])

  useEffect(() => {
    const dpr = gl.getPixelRatio()
    reflector.getRenderTarget().setSize(Math.floor(size.width * dpr * scale), Math.floor(size.height * dpr * scale))
  }, [size, gl, reflector, scale])

  useEffect(
    () => () => {
      reflector.getRenderTarget().dispose()
      reflector.material.dispose()
      reflector.geometry.dispose()
    },
    [reflector],
  )

  useFrame(({ clock }) => {
    const u = reflector.material.uniforms
    u.uTime.value = clock.elapsedTime
    u.uNight.value = runtime.night
    u.uDeep.value.lerpColors(DAY.waterDeep, NIGHT.waterDeep, runtime.night)
    u.uGlint.value.lerpColors(DAY.glint, NIGHT.glint, runtime.night)
    u.uLight.value.copy(sharedLight)
    u.uSun.value.copy(sharedSun)
    u.uMoon.value.copy(MOON_DIR)
  })

  return <primitive object={reflector} />
}
