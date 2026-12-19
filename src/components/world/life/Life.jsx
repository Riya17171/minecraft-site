import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { runtime, groundAt, heightAt } from '../../../state/store.js'
import { mulberry32 } from '../../../world/noise.js'
import { KINDS, townsfolk } from './models.js'

// Animals and townsfolk wandering the world, birds and butterflies in the
// air. Each kind is drawn with one instanced mesh per body part, so the whole
// population costs a couple of dozen draw calls. Click anything to get a
// reaction; small animals scatter when the cursor sweeps over them.

const { sin, cos, abs, min, max, hypot, atan2, PI } = Math
const TAU = PI * 2
const damp = THREE.MathUtils.damp
const smooth = THREE.MathUtils.smoothstep

const FOLK = {
  farmer: townsfolk({ shirt: 0x6f8f4e, pants: 0x5a4632, hair: 0x6b4a2b, hat: 'straw', apron: 0xb59a6a }),
  baker: townsfolk({ shirt: 0xe4dccd, pants: 0x3e4a66, hair: 0x2e2018, hat: 'bun', apron: 0xfaf6ee, skin: 0xc98f6b }),
  fisher: townsfolk({ shirt: 0x3d6f8f, pants: 0x3a3a40, hair: 0xb9b2a6, hat: 'beard', cap: 0xc9b26a, skin: 0xd9a07c }),
  traveler: townsfolk({ shirt: 0x8f3f3a, pants: 0x4a3a2e, hair: 0x2a1c14, hat: 'cap', cap: 0x2f4a3a, skin: 0x8d5a3c }),
  kid: townsfolk({ shirt: 0xe0b23a, pants: 0x3a5f8f, hair: 0x4a2e1c, hat: 'cap', cap: 0xc9453a, skin: 0xe9bb96 }),
}
const DEFS = { ...KINDS, ...FOLK }

// How each kind gets around. Speeds in blocks per second; stride is gait
// phase (radians) per block travelled.
const WAYS = {
  sheep: { walk: 0.75, run: 2.6, stride: [5.2, 3.6], acts: { walk: 0.45, graze: 0.35, look: 0.2 }, idle: [2, 6], skittish: false },
  hen: { walk: 1.0, run: 3.2, stride: [11, 8], acts: { walk: 0.5, peck: 0.32, look: 0.18 }, idle: [1, 3.5], skittish: true },
  rabbit: { walk: 1.5, run: 4.6, stride: [10.5, 6.5], acts: { walk: 0.45, look: 0.55 }, idle: [1.5, 5], skittish: true },
  fox: { walk: 1.3, run: 4.4, stride: [5.7, 3.9], acts: { run: 0.4, walk: 0.25, sniff: 0.2, pounce: 0.15 }, idle: [1.5, 4], skittish: false },
  folk: { walk: 1.15, run: 3.0, stride: [4.5, 3.4], acts: { walk: 0.55, look: 0.3, wave: 0.15 }, idle: [2, 5], skittish: false },
  kid: { walk: 1.6, run: 3.4, stride: [6.2, 4.4], acts: { run: 0.45, chase: 0.25, look: 0.2, wave: 0.1 }, idle: [0.8, 2.5], skittish: false },
}
const wayOf = (kind) => WAYS[kind] || (kind === 'kid' ? WAYS.kid : WAYS.folk)

const GROUND = [
  { kind: 'sheep', home: [24, 66], r: 7, n: 4 },
  { kind: 'sheep', home: [-62, 27], r: 8, n: 3 },
  { kind: 'hen', home: [16, 59], r: 5, n: 5 },
  { kind: 'rabbit', home: [31, 67], r: 5, n: 2 },
  { kind: 'rabbit', home: [15, 69], r: 4, n: 2 },
  { kind: 'rabbit', home: [-50, 46], r: 6, n: 2 },
  { kind: 'fox', home: [14, 46], r: 20, n: 1 },
  { kind: 'fox', home: [56, -34], r: 12, n: 1 },
  { kind: 'farmer', home: [20, 63], r: 8, n: 1 },
  { kind: 'baker', home: [4, 60], r: 5, n: 1 },
  { kind: 'fisher', home: [17, 47], r: 3, n: 1 },
  { kind: 'traveler', home: [56, 45], r: 9, n: 1 },
  { kind: 'kid', home: [14, 60], r: 7, n: 1, scale: 0.68 },
]
const WOOL = [0xffffff, 0xffffff, 0xb9b6b0, 0x8a6a50, 0xffffff, 0x6f6a66, 0xffffff]

const FLOCKS = [
  { kind: 'gull', c: [2, 16], R: 26, h: 26, n: 7, w: 0.16, ry: 0.72, scale: 1.35 },
  // a small flock that sweeps across the opening view, close enough to see wings beat
  { kind: 'gull', c: [16, 58], R: 15, h: 24, n: 4, w: -0.24, ry: 0.55, scale: 1.25 },
  { kind: 'gull', c: [36, -18], R: 16, h: 33, n: 5, w: -0.2, ry: 0.8, scale: 1.35 },
  { kind: 'gull', c: [-60, 10], R: 14, h: 28, n: 4, w: 0.22, ry: 0.9, scale: 1.35 },
  { kind: 'hawk', c: [70, -72], R: 22, h: 66, n: 1, w: 0.07, ry: 1, scale: 2.3 },
  { kind: 'hawk', c: [-44, -60], R: 18, h: 56, n: 1, w: -0.08, ry: 1, scale: 2.3 },
]
const MEADOWS = [
  { c: [25, 86.5], r: 3, n: 5, minY: 17.5 }, // around the girl on the cliff edge
  { c: [24, 66], r: 6, n: 4 },
  { c: [11, 58], r: 4, n: 3 },
  { c: [-62, 32], r: 5, n: 2 },
  { c: [58, 46], r: 4, n: 2 },
]
const WINGS = [0xff8a2a, 0xffd23a, 0x6fb8ff, 0xfff6e6, 0xff6fae, 0xb48cff]

const LINES = {
  farmer: ['Lovely evening for it.', 'The sheep never listen to me.', 'The spool in the workshop warns you before the line breaks.'],
  baker: ['Riya lives in the cottage by the lake.', 'That white archive keeps every record, even when the roads are cut.'],
  fisher: ['Nothing biting today.', 'Those towers out west are Raftis. Knock one over and no write is lost.'],
  traveler: ['Take the trail up the mountain. The portal carries messages to Riya.', 'The shop down by the water is Vela. Riya built it, checkout and all.'],
  kid: ['Catch me if you can!', 'I am faster than the fox!'],
}
const NOISES = { sheep: ['Baa!', 'Baaa?', 'Mbaa.'], hen: ['Bawk!', 'Buk buk?', 'BAWK!'], fox: ['Yip!', 'Yip yip!'], hawk: ['Kreee!'] }

// ------------------------------------------------------------- geometry
const _col = new THREE.Color()
function partGeometry(boxes) {
  const geos = boxes.map(([sx, sy, sz, cx, cy, cz, hex]) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).translate(cx, cy, cz)
    g.deleteAttribute('uv')
    _col.setHex(hex)
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set([_col.r, _col.g, _col.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  })
  return mergeGeometries(geos)
}

function blobTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  grd.addColorStop(0, 'rgba(0,0,0,0.5)')
  grd.addColorStop(0.6, 'rgba(0,0,0,0.28)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

const BIG = new THREE.Sphere(new THREE.Vector3(), 1e5)
const standable = (x, z) => {
  const g = groundAt(x, z)
  return g >= 10 && heightAt(x, z) <= g
}
const wrap = (a) => atan2(sin(a), cos(a))
const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt))

function pick(weights) {
  let total = 0
  for (const k in weights) total += weights[k]
  let r = Math.random() * total
  for (const k in weights) {
    r -= weights[k]
    if (r <= 0) return k
  }
  return Object.keys(weights)[0]
}

// ------------------------------------------------------------- system
function buildSystem(quality) {
  const low = quality === 'low'
  const rnd = mulberry32(4242)
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 })
  const kinds = {}
  const all = []

  const kindOf = (name) => {
    if (!kinds[name]) {
      const def = DEFS[name]
      kinds[name] = { name, def, list: [], meshes: {}, work: {}, byName: Object.fromEntries(def.parts.map((p) => [p.name, p])) }
    }
    return kinds[name]
  }
  const newPose = (def) => Object.fromEntries(def.parts.map((p) => [p.name, p.pivots.map(() => [0, 0, 0, 0, 0, 0])]))

  // walkers
  for (const g of GROUND) {
    for (let i = 0; i < g.n; i++) {
      let x = g.home[0]
      let z = g.home[1]
      for (let k = 0; k < 30; k++) {
        const a = rnd() * TAU
        const d = rnd() * g.r
        if (standable(g.home[0] + cos(a) * d, g.home[1] + sin(a) * d)) {
          x = g.home[0] + cos(a) * d
          z = g.home[1] + sin(a) * d
          break
        }
      }
      const K = kindOf(g.kind)
      const gy = groundAt(x, z)
      const c = {
        type: 'ground',
        kind: g.kind,
        K,
        way: wayOf(g.kind),
        folk: !!FOLK[g.kind],
        slot: K.list.length,
        home: g.home,
        r: g.r,
        x,
        z,
        gy,
        y: gy,
        yaw: rnd() * TAU,
        tyaw: 0,
        tx: x,
        tz: z,
        mode: 'idle',
        act: 'look',
        timer: rnd() * 3,
        move: 0,
        runAmt: 0,
        phase: rnd() * 10,
        seed: rnd() * 100,
        headYaw: 0,
        headYawT: 0,
        graze: 0,
        flap: 0,
        hopT: -1,
        hopH: 0,
        hopFwd: 0,
        wave: 0,
        talk: 0,
        attn: 0,
        lift: 0,
        scale: (g.scale || 1) * (g.kind === 'sheep' ? 0.95 + rnd() * 0.12 : 1),
        tint: g.kind === 'sheep' ? WOOL[(all.length * 3 + i) % WOOL.length] : null,
        line: 0,
        pose: newPose(K.def),
      }
      c.tyaw = c.yaw
      K.list.push(c)
      all.push(c)
    }
  }

  // birds
  const flocks = []
  for (const f of FLOCKS) {
    const n = low ? Math.ceil(f.n / 2) : f.n
    const F = { ...f, sc: 0, scT: 0, birds: [] }
    const K = kindOf(f.kind)
    const base = rnd() * TAU
    for (let i = 0; i < n; i++) {
      const c = {
        type: 'bird',
        kind: f.kind,
        K,
        F,
        slot: K.list.length,
        th: base - i * 0.1 * Math.sign(f.w) + rnd() * 0.05,
        dr: (rnd() - 0.5) * 4,
        dh: (rnd() - 0.5) * 3,
        sr: rnd() - 0.3,
        sh: 0.4 + rnd(),
        seed: rnd() * 100,
        x: 0,
        y: 0,
        z: 0,
        px: null,
        yaw: 0,
        pitch: 0,
        bank: 0,
        lift: 0,
        flapAmt: 1,
        scale: f.scale * (0.9 + rnd() * 0.2),
        pose: newPose(K.def),
      }
      F.birds.push(c)
      K.list.push(c)
      all.push(c)
    }
    flocks.push(F)
  }

  // butterflies
  for (const m of MEADOWS) {
    const n = low ? Math.ceil(m.n / 2) : m.n
    const K = kindOf('butterfly')
    for (let i = 0; i < n; i++) {
      const c = {
        type: 'butterfly',
        kind: 'butterfly',
        K,
        slot: K.list.length,
        m,
        o: Array.from({ length: 6 }, () => rnd() * TAU),
        sp: 0.7 + rnd() * 0.6,
        seed: rnd() * 100,
        x: m.c[0],
        y: 0,
        z: m.c[1],
        gyS: null,
        px: null,
        yaw: 0,
        pitch: 0,
        bank: 0,
        lift: 0,
        dart: 0,
        scale: m.minY ? 1.8 : 1.6,
        tint: WINGS[(K.list.length * 5) % WINGS.length],
        pose: newPose(K.def),
      }
      K.list.push(c)
      all.push(c)
    }
  }

  // one instanced mesh per body part per kind
  const meshes = []
  for (const K of Object.values(kinds)) {
    for (const part of K.def.parts) {
      const mesh = new THREE.InstancedMesh(partGeometry(part.boxes), material, K.list.length * part.pivots.length)
      mesh.frustumCulled = false
      mesh.boundingSphere = BIG
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      if (part.tint) {
        K.list.forEach((c) => {
          _col.setHex(c.tint ?? 0xffffff)
          for (let j = 0; j < part.pivots.length; j++) mesh.setColorAt(c.slot * part.pivots.length + j, _col)
        })
      }
      K.meshes[part.name] = mesh
      K.work[part.name] = new THREE.Matrix4()
      meshes.push(mesh)
    }
  }

  // soft blob shadows under everything that walks
  const walkers = all.filter((c) => c.type === 'ground')
  const shadow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    walkers.length,
  )
  shadow.frustumCulled = false
  shadow.boundingSphere = BIG
  shadow.renderOrder = 1

  // invisible click targets, one box per creature
  const hit = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    all.length,
  )
  hit.frustumCulled = false
  hit.boundingSphere = BIG

  return { kinds, all, walkers, flocks, meshes, shadow, hit, material }
}

// ------------------------------------------------------------- poses
function set(a, rx = 0, ry = 0, rz = 0, tx = 0, ty = 0, tz = 0) {
  a[0] = rx
  a[1] = ry
  a[2] = rz
  a[3] = tx
  a[4] = ty
  a[5] = tz
}

const POSE = {
  sheep(c, P, t) {
    const m = c.move
    const s = sin(c.phase)
    const tuck = c.lift > 0.05 ? 0.5 : 0
    set(P.leg[0], s * 0.55 * m - tuck)
    set(P.leg[3], s * 0.55 * m + tuck)
    set(P.leg[1], -s * 0.55 * m - tuck)
    set(P.leg[2], -s * 0.55 * m + tuck)
    set(P.body[0], 0, 0, s * 0.03 * m, 0, abs(s) * 0.035 * m + sin(t * 1.8 + c.seed) * 0.006)
    set(P.head[0], c.graze * (1.05 + sin(t * 8 + c.seed) * 0.05) - 0.1 * (1 - c.graze), c.headYaw * (1 - c.graze * 0.7))
  },
  hen(c, P, t) {
    const m = c.move
    const s = sin(c.phase)
    set(P.leg[0], s * 0.8 * m)
    set(P.leg[1], -s * 0.8 * m)
    set(P.body[0], 0, 0, s * 0.07 * m, 0, abs(s) * 0.02 * m)
    const peck = c.act === 'peck' && c.mode === 'idle' ? max(0, sin(t * 7 + c.seed)) ** 4 : 0
    set(P.head[0], peck * 1.1, c.headYaw, 0, 0, 0, cos(c.phase) * 0.035 * m)
    const f = 0.04 + c.flap * (0.5 + 0.6 * sin(t * 30))
    set(P.wing[0], 0, 0, -f)
    set(P.wing[1], 0, 0, f)
  },
  rabbit(c, P, t) {
    const m = c.move
    const h = (((c.phase / TAU) % 1) + 1) % 1
    const air = sin(h * PI)
    c.lift = max(c.lift, air * 0.22 * m)
    set(P.body[0], -0.35 * cos(h * PI) * m * air)
    const sniff = (1 - m) * sin(t * 12 + c.seed) * 0.03
    set(P.head[0], sniff, c.headYaw, 0, 0, 0, sniff * 0.6)
    set(P.leg[0], -0.6 * air * m)
    set(P.leg[1], -0.6 * air * m)
    set(P.leg[2], 0.9 * air * m)
    set(P.leg[3], 0.9 * air * m)
  },
  fox(c, P, t) {
    const m = c.move
    const run = c.runAmt
    const ph = c.phase
    const sw = sin(ph)
    const sb = sin(ph + 2.4)
    const amp = (0.5 + 0.45 * run) * m
    set(P.leg[0], THREE.MathUtils.lerp(sw, sw, run) * amp)
    set(P.leg[1], THREE.MathUtils.lerp(-sw, sw * 0.85, run) * amp)
    set(P.leg[2], THREE.MathUtils.lerp(-sw, sb, run) * amp)
    set(P.leg[3], THREE.MathUtils.lerp(sw, sb * 0.85, run) * amp)
    set(P.body[0], sin(ph + 1.2) * 0.1 * run * m, 0, 0, 0, abs(sw) * (0.02 + 0.05 * run) * m)
    const sniff = c.act === 'sniff' && c.mode === 'idle' ? 0.45 + sin(t * 9) * 0.05 : 0
    const dive = c.lift > 0.05 ? 0.5 : 0
    set(P.head[0], -0.08 * run * m + sniff + dive, c.headYaw)
    set(P.tail[0], THREE.MathUtils.lerp(-0.3, 0.12, max(m, run)) + sin(ph) * 0.08 * run, sin(t * 1.7 + c.seed) * 0.25 * (1 - m))
  },
  folk(c, P, t) {
    const m = c.move
    const s = sin(c.phase)
    const amp = 0.55 + 0.25 * c.runAmt
    set(P.leg[0], s * amp * m)
    set(P.leg[1], -s * amp * m)
    const w = c.wave
    set(P.arm[0], -s * 0.5 * m * (1 - w), 0, -2.7 * w + sin(t * 11) * 0.28 * w)
    set(P.arm[1], s * 0.5 * m, 0, 0.06)
    set(P.body[0], c.runAmt * 0.18 * m, 0, 0, 0, abs(s) * 0.04 * m + sin(t * 1.6 + c.seed) * 0.006)
    set(P.head[0], sin(t * 9) * 0.07 * c.talk, c.headYaw)
  },
  wings(c, P, t, f) {
    set(P.wingL[0], 0, 0, -f)
    set(P.wingR[0], 0, 0, f)
  },
}
const poseOf = (c) => POSE[c.kind] || POSE.folk

// ------------------------------------------------------------- matrices
const _e = new THREE.Euler(0, 0, 0, 'YXZ')
const _q = new THREE.Quaternion()
const _v = new THREE.Vector3()
const _s = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _root = new THREE.Matrix4()
const _extra = new THREE.Matrix4()
const ZERO = [0, 0, 0]

function writeCreature(c, hidden) {
  const K = c.K
  _e.set(c.pitch || 0, c.yaw, c.bank || 0, 'YXZ')
  _q.setFromEuler(_e)
  _v.set(c.x, c.y + c.lift, c.z)
  _s.setScalar(hidden ? 0 : c.scale)
  _root.compose(_v, _q, _s)
  for (const part of K.def.parts) {
    const parent = part.parent ? K.byName[part.parent] : null
    const pm = parent ? K.work[parent.name] : _root
    const ppv = parent ? parent.pivots[0] : ZERO
    const pose = c.pose[part.name]
    const n = part.pivots.length
    for (let j = 0; j < n; j++) {
      const pv = part.pivots[j]
      const ps = pose[j]
      _e.set(ps[0], ps[1], ps[2], 'YXZ')
      _q.setFromEuler(_e)
      _v.set(pv[0] - ppv[0] + ps[3], pv[1] - ppv[1] + ps[4], pv[2] - ppv[2] + ps[5])
      _s.set(1, 1, 1)
      _m.compose(_v, _q, _s)
      const out = j === 0 ? K.work[part.name] : _extra
      out.multiplyMatrices(pm, _m)
      K.meshes[part.name].setMatrixAt(c.slot * n + j, out)
    }
  }
}

// ------------------------------------------------------------- behaviour
function pickTarget(c, far = false) {
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * TAU
    const d = (far ? 0.55 + Math.random() * 0.45 : 0.15 + Math.random() * 0.85) * c.r
    const tx = c.home[0] + cos(a) * d
    const tz = c.home[1] + sin(a) * d
    if (hypot(tx - c.x, tz - c.z) < (far ? c.r * 0.5 : 1.5)) continue
    if (standable(tx, tz)) {
      c.tx = tx
      c.tz = tz
      return true
    }
  }
  return false
}

function startIdle(c) {
  c.mode = 'idle'
  const way = c.way
  c.act = pick(Object.fromEntries(Object.entries(way.acts).filter(([k]) => !['walk', 'run', 'chase', 'pounce', 'wave'].includes(k))))
  c.timer = way.idle[0] + Math.random() * (way.idle[1] - way.idle[0])
  if (c.act === 'look') c.headYawT = (Math.random() - 0.5) * 1.6
}

function flee(c, sx, sz) {
  if (c.mode === 'flee' && c.timer > 0.6) return
  let ax = c.x - sx
  let az = c.z - sz
  const l = hypot(ax, az) || 1
  ax /= l
  az /= l
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 2]) {
    const ca = cos(turn)
    const sa = sin(turn)
    const dx = ax * ca - az * sa
    const dz = ax * sa + az * ca
    const tx = c.x + dx * 4.5
    const tz = c.z + dz * 4.5
    if (standable(tx, tz) && hypot(tx - c.home[0], tz - c.home[1]) < c.r * 1.8) {
      c.tx = tx
      c.tz = tz
      c.mode = 'flee'
      c.timer = 1.6
      if (c.kind === 'hen') c.flap = 1
      return
    }
  }
}

function hop(c, h, dur, fwd = 0) {
  if (c.hopT >= 0) return
  c.hopT = 0
  c.hopH = h
  c.hopDur = dur
  c.hopFwd = fwd
}

function updateWalker(c, dt, t, ctx) {
  const way = c.way
  const still = ctx.reduced
  c.timer -= dt

  if (c.mode === 'idle') {
    if (c.act === 'look' && Math.random() < dt * 0.4) c.headYawT = (Math.random() - 0.5) * 1.6
    if (c.timer <= 0 && !still) {
      const next = pick(way.acts)
      if (next === 'walk' || next === 'run') {
        if (pickTarget(c, next === 'run')) c.mode = next
        else startIdle(c)
      } else if (next === 'chase' && ctx.hens.length) {
        const h = ctx.hens[Math.floor(Math.random() * ctx.hens.length)]
        c.tx = h.x
        c.tz = h.z
        c.mode = 'run'
      } else if (next === 'pounce') {
        hop(c, 0.9, 0.7, 2.2)
        c.timer = 1.2
      } else if (next === 'wave') {
        if (ctx.camDist(c) < 45) {
          c.mode = 'wave'
          c.timer = 2.2
          c.tyaw = ctx.camYaw(c)
        } else startIdle(c)
      } else {
        startIdle(c)
        c.act = next
      }
    }
  } else if (c.mode === 'wave' || c.mode === 'talk') {
    if (c.timer <= 0) startIdle(c)
  } else {
    const dx = c.tx - c.x
    const dz = c.tz - c.z
    const d = hypot(dx, dz)
    if (d < 0.3 || (c.mode === 'flee' && c.timer <= 0)) startIdle(c)
    else if (!still) {
      let sp = c.mode === 'walk' ? way.walk : way.run * (c.mode === 'flee' ? 1.15 : 1)
      if (c.kind === 'rabbit') {
        const h = (((c.phase / TAU) % 1) + 1) % 1
        sp *= 0.35 + 1.3 * sin(h * PI)
      }
      sp *= c.scale > 0.8 ? 1 : 1.1
      const step = min(d, sp * dt)
      const ux = dx / d
      const uz = dz / d
      const nx = c.x + ux * step
      const nz = c.z + uz * step
      const ahead = 0.35 * c.scale
      const g = groundAt(nx, nz)
      if (standable(nx + ux * ahead, nz + uz * ahead) && standable(nx, nz) && abs(g - c.gy) <= 1) {
        c.x = nx
        c.z = nz
        c.gy = g
        const stride = THREE.MathUtils.lerp(way.stride[0], way.stride[1], c.runAmt)
        c.phase += (step * stride) / c.scale
      } else if (!pickTarget(c)) startIdle(c)
      c.tyaw = atan2(dx, dz)
    }
  }

  // reactions and blends
  if (c.hopT >= 0) {
    c.hopT += dt / c.hopDur
    if (c.hopFwd) {
      const nx = c.x + sin(c.yaw) * c.hopFwd * dt / c.hopDur
      const nz = c.z + cos(c.yaw) * c.hopFwd * dt / c.hopDur
      if (standable(nx, nz) && abs(groundAt(nx, nz) - c.gy) <= 1) {
        c.x = nx
        c.z = nz
        c.gy = groundAt(nx, nz)
      }
    }
    if (c.hopT >= 1) c.hopT = -1
  }
  c.lift = c.hopT >= 0 ? sin(c.hopT * PI) * c.hopH : 0

  const moving = c.mode === 'walk' || c.mode === 'run' || c.mode === 'flee'
  c.move = damp(c.move, moving && !still ? 1 : 0, 7, dt)
  c.runAmt = damp(c.runAmt, c.mode === 'run' || c.mode === 'flee' ? 1 : 0, 4, dt)
  c.graze = damp(c.graze, c.mode === 'idle' && c.act === 'graze' ? 1 : 0, 3, dt)
  c.flap = damp(c.flap, 0, 2.2, dt)
  c.wave = damp(c.wave, c.mode === 'wave' || (c.mode === 'talk' && c.timer > 1.6) ? 1 : 0, 6, dt)
  c.talk = damp(c.talk, c.mode === 'talk' ? 1 : 0, 6, dt)
  c.attn = damp(c.attn, ctx.hovered === c || c.mode === 'talk' || c.mode === 'wave' ? 1 : 0, 5, dt)
  if (c.mode === 'talk' || c.mode === 'wave') c.tyaw = ctx.camYaw(c)
  c.yaw = dampAngle(c.yaw, c.tyaw, c.mode === 'flee' ? 10 : 5, dt)
  const look = THREE.MathUtils.clamp(wrap(ctx.camYaw(c) - c.yaw), -1.1, 1.1)
  c.headYaw = damp(c.headYaw, THREE.MathUtils.lerp(c.mode === 'idle' ? c.headYawT : 0, look, c.attn), 4, dt)
  c.y = damp(c.y, c.gy, 12, dt)
  poseOf(c)(c, c.pose, t)
}

function updateBird(c, dt, t) {
  const F = c.F
  c.th += F.w * dt * (1 + F.sc * 1.2)
  const R = F.R + c.dr + F.sc * c.sr * 10
  const x = F.c[0] + cos(c.th) * R
  const z = F.c[1] + sin(c.th) * R * F.ry
  const y = F.h + c.dh + sin(t * 0.45 + c.seed) * 1.6 + F.sc * c.sh * 7
  if (c.px === null) {
    c.px = x
    c.py = y
    c.pz = z
  }
  const vx = x - c.px
  const vy = y - c.py
  const vz = z - c.pz
  const hv = hypot(vx, vz)
  if (hv > 1e-5) {
    const yaw = atan2(vx, vz)
    const turn = wrap(yaw - c.yaw) / max(dt, 1e-3)
    c.yaw = dampAngle(c.yaw, yaw, 8, dt)
    c.bank = damp(c.bank, THREE.MathUtils.clamp(-turn * 0.6, -0.7, 0.7), 3, dt)
    c.pitch = damp(c.pitch, -atan2(vy, hv) * 0.8, 3, dt)
  }
  c.px = x
  c.py = y
  c.pz = z
  c.x = x
  c.y = y
  c.z = z
  const hawk = c.kind === 'hawk'
  const wantFlap = hawk ? (sin(t * 0.21 + c.seed) > 0.85 ? 1 : 0) : sin(t * 0.5 + c.seed * 3) > -0.3 || F.sc > 0.2 ? 1 : 0
  c.flapAmt = damp(c.flapAmt, wantFlap, 2, dt)
  const rate = hawk ? 4.5 : 9 + F.sc * 5
  const f = (hawk ? 0.1 : 0.14) + c.flapAmt * (hawk ? 0.45 : 0.6) * sin(t * rate + c.seed)
  POSE.wings(c, c.pose, t, f)
}

function updateButterfly(c, dt, t) {
  const m = c.m
  const o = c.o
  const s = c.sp
  const r = m.r
  const x = m.c[0] + sin(t * 0.35 * s + o[0]) * r * 0.8 + sin(t * 1.1 * s + o[1]) * r * 0.25
  const z = m.c[1] + cos(t * 0.29 * s + o[2]) * r * 0.8 + cos(t * 0.9 * s + o[3]) * r * 0.25
  const base = max(groundAt(x, z) + 0.7, m.minY || 0)
  c.gyS = c.gyS === null ? base : damp(c.gyS, base, 2.5, dt)
  c.dart = damp(c.dart, 0, 0.6, dt)
  const y = c.gyS + 0.4 + sin(t * 1.7 + o[4]) * 0.35 + sin(t * 4.3 + o[5]) * 0.1 + c.dart * 3.2
  if (c.px === null) {
    c.px = x
    c.pz = z
  }
  const vx = x - c.px
  const vz = z - c.pz
  if (hypot(vx, vz) > 1e-5) c.yaw = dampAngle(c.yaw, atan2(vx, vz), 6, dt)
  c.px = x
  c.pz = z
  c.x = x
  c.y = y
  c.z = z
  const beat = abs(sin(t * 15 * (1 + c.dart) + c.seed))
  c.lift = beat * 0.04
  POSE.wings(c, c.pose, t, 0.25 + beat * 1.0)
}

// ------------------------------------------------------------- component
export default function Life({ quality }) {
  const sys = useMemo(() => buildSystem(quality), [quality])
  const [bubble, setBubble] = useState(null)
  const bubbleAnchor = useRef()
  const bubbleState = useRef({ c: null, until: 0 })
  const hovered = useRef(null)
  const lastPointer = useRef({ x: 0, y: 0, moved: -10 })
  const ray = useMemo(() => new THREE.Raycaster(), [])
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), w: new THREE.Vector3() }), [])

  // The world lives as long as the page, so nothing here is disposed; only
  // put the cursor back if the scene goes away.
  useEffect(() => {
    if (import.meta.env.DEV) window.__life = sys
    return () => (document.body.style.cursor = '')
  }, [sys])

  const say = (c, text) => {
    bubbleState.current = { c, until: performance.now() + 2600 + text.length * 35 }
    setBubble({ text, id: Math.random() })
  }

  const onClick = (e) => {
    e.stopPropagation()
    const c = sys.all[e.instanceId]
    if (!c) return
    const cam = e.camera.position
    if (c.type === 'bird') {
      c.F.scT = 1
      if (c.kind === 'hawk') say(c, 'Kreee!')
      return
    }
    if (c.type === 'butterfly') {
      c.dart = 1
      return
    }
    const noise = NOISES[c.kind]
    if (c.folk) {
      const lines = LINES[c.kind]
      say(c, lines[c.line++ % lines.length])
      c.mode = 'talk'
      c.timer = 3.2
      return
    }
    if (c.kind === 'sheep') hop(c, 0.55, 0.5)
    if (c.kind === 'fox') {
      c.yaw = c.tyaw = atan2(c.x - cam.x, c.z - cam.z)
      hop(c, 0.9, 0.7, 2.2)
    }
    if (c.kind === 'hen' || c.kind === 'rabbit') flee(c, cam.x, cam.z)
    if (c.kind === 'hen') c.flap = 1
    if (noise) say(c, noise[Math.floor(Math.random() * noise.length)])
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const cam = state.camera.position
    const reduced = runtime.reducedMotion
    const hens = sys.kinds.hen ? sys.kinds.hen.list : []

    // has the cursor moved lately? then sweep it like a hand over the meadow
    const p = state.pointer
    const lp = lastPointer.current
    if (p.x !== lp.x || p.y !== lp.y) {
      lp.x = p.x
      lp.y = p.y
      lp.moved = t
    }
    const sweeping = t - lp.moved < 0.8
    if (sweeping) ray.setFromCamera(p, state.camera)

    const ctx = {
      reduced,
      hens,
      hovered: hovered.current,
      camDist: (c) => hypot(cam.x - c.x, cam.z - c.z),
      camYaw: (c) => atan2(cam.x - c.x, cam.z - c.z),
    }

    for (const F of sys.flocks) {
      F.scT = damp(F.scT, 0, 0.35, dt)
      F.sc = damp(F.sc, F.scT, 1.6, dt)
    }

    const kid = sys.kinds.kid?.list[0]
    for (const c of sys.all) {
      if (c.type === 'ground') {
        if (c.way.skittish) {
          if (sweeping) {
            tmp.v.set(c.x, c.y + 0.3, c.z).sub(ray.ray.origin)
            const along = tmp.v.dot(ray.ray.direction)
            if (along > 0 && along < 70) {
              tmp.w.copy(ray.ray.direction).multiplyScalar(along)
              const off = tmp.v.distanceTo(tmp.w)
              if (off < 1.4 + along * 0.025) flee(c, ray.ray.origin.x + tmp.w.x, ray.ray.origin.z + tmp.w.z)
            }
          }
          if (kid && hypot(kid.x - c.x, kid.z - c.z) < 1.8) flee(c, kid.x, kid.z)
        }
        updateWalker(c, dt, t, ctx)
        writeCreature(c, false)
      } else if (c.type === 'bird') {
        updateBird(c, dt, t)
        writeCreature(c, reduced)
      } else {
        updateButterfly(c, dt, t)
        writeCreature(c, reduced)
      }
    }
    for (const m of sys.meshes) m.instanceMatrix.needsUpdate = true

    // shadows
    sys.walkers.forEach((c, i) => {
      const sz = (c.K.def.shadow || 0.5) * c.scale * (1 - min(0.5, c.lift * 0.5))
      tmp.v.set(c.x, c.gy + 0.02, c.z)
      _q.identity()
      _s.set(sz * 1.6, 1, sz * 1.9)
      _m.compose(tmp.v, _q, _s)
      sys.shadow.setMatrixAt(i, _m)
    })
    sys.shadow.instanceMatrix.needsUpdate = true

    // click targets
    sys.all.forEach((c, i) => {
      const [sx, sy, sz] = c.K.def.size
      const k = c.type === 'ground' ? 1.15 : 1.9
      const hide = c.type !== 'ground' && reduced
      _e.set(0, c.yaw, 0, 'YXZ')
      _q.setFromEuler(_e)
      tmp.v.set(c.x, c.y + c.lift + (c.type === 'ground' ? sy * c.scale * 0.5 : 0), c.z)
      _s.set(sx * c.scale * k, sy * c.scale * k, sz * c.scale * k)
      if (hide) _s.setScalar(0)
      _m.compose(tmp.v, _q, _s)
      sys.hit.setMatrixAt(i, _m)
    })
    sys.hit.instanceMatrix.needsUpdate = true

    // speech bubble follows whoever is talking
    const b = bubbleState.current
    if (b.c && bubbleAnchor.current) {
      const c = b.c
      bubbleAnchor.current.position.set(c.x, c.y + c.lift + c.K.def.size[1] * c.scale + 0.45, c.z)
      if (performance.now() > b.until) {
        b.c = null
        setBubble(null)
      }
    }
  })

  return (
    <group>
      {sys.meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
      <primitive object={sys.shadow} />
      <primitive
        object={sys.hit}
        onClick={onClick}
        onPointerMove={(e) => {
          e.stopPropagation()
          const c = sys.all[e.instanceId]
          if (c && hovered.current !== c) {
            hovered.current = c
            document.body.style.cursor = 'pointer'
          }
        }}
        onPointerOut={() => {
          hovered.current = null
          document.body.style.cursor = ''
        }}
      />
      <group ref={bubbleAnchor}>
        {bubble && (
          <Html center zIndexRange={[6, 0]} wrapperClass="nametag-wrap">
            <div key={bubble.id} className="critter-bubble">
              {bubble.text}
            </div>
          </Html>
        )}
      </group>
    </group>
  )
}
