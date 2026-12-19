import * as THREE from 'three'

const c = (hex) => new THREE.Color(hex)

// Everything that changes between sunset and night. The scene blends
// between these two with runtime.night (0..1).
export const DAY = {
  skyTop: c('#1f3f9a'),
  skyMid: c('#5866bf'),
  skyHorizon: c('#e8929c'),
  skyWarm: c('#ff9a4e'),
  sunGlow: c('#ffb877'),
  fog: c('#a487bd'),
  fogDensity: 0.0019,
  hemiSky: c('#b7bcff'),
  hemiGround: c('#7a5a40'),
  hemiI: 2.6,
  key: c('#ffb276'),
  keyI: 7.5,
  waterDeep: c('#3b4f93'),
  glint: c('#ffd29a'),
  cloudLit: c('#ffc3cf'),
  cloudShade: c('#a08fd4'),
}

export const NIGHT = {
  skyTop: c('#030a26'),
  skyMid: c('#0a1a55'),
  skyHorizon: c('#18388a'),
  skyWarm: c('#1f3f94'),
  sunGlow: c('#5f86ea'),
  fog: c('#0f2160'),
  fogDensity: 0.003,
  hemiSky: c('#4466d6'),
  hemiGround: c('#101833'),
  hemiI: 2.1,
  key: c('#9db8ff'),
  keyI: 3.2,
  waterDeep: c('#06123a'),
  glint: c('#cfe0ff'),
  cloudLit: c('#2d438f'),
  cloudShade: c('#141f5a'),
}

const deg = THREE.MathUtils.degToRad

// Visible sun: low on the horizon, left of the hero view.
export function sunDirection(target, drift = 0) {
  const az = deg(-31) // low on the left, clear of the title
  const el = deg(9.5 - drift * 16) // sinks as you travel
  return target.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize()
}

// placed in the open sky above the lake, right of the title, so its light path falls on visible water
export const MOON_DIR = new THREE.Vector3(0.04, 0.285, -0.957).normalize()

// Light directions are cheated a little from the visible sun and moon so
// faces toward the camera still catch warm light.
export const KEY_DAY = new THREE.Vector3(-0.8, 0.42, 0.16).normalize()
export const KEY_NIGHT = new THREE.Vector3(0.3, 0.66, -0.52).normalize()

export const SHADOW_CENTER = new THREE.Vector3(-4, 12, 18)
