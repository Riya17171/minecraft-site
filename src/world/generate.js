// Builds the voxel world and meshes it into chunk geometries.
// Pure function: runs inside a Web Worker (see world.worker.js).

import {
  WORLD,
  LAKE,
  RIVERS,
  PEAKS,
  CHARACTER,
  PLATEAU,
  HERO,
  COTTAGE,
  HOUSES,
  PROJECT_SITES,
  TRAIL,
  SIGNS,
  PORTAL,
  LANTERNS,
  signPlacement,
  trailHeightAt,
} from './layout.js'
import { B, PALETTE, EMISSIVE_START, BOOK_COLORS } from './blocks.js'
import { createNoise2D, mulberry32, hash3, smoothstep, lerp, distToPolyline } from './noise.js'

const { W, D, H, X0, Z0, CHUNK } = WORLD

export function generateWorld(report = () => {}) {
  const vox = new Uint8Array(W * D * H)
  const colMax = new Uint8Array(W * D) // highest non-air y + 1
  const ground = new Uint8Array(W * D) // natural terrain top
  const surf = new Uint8Array(W * D) // surface block id
  const biome = new Float32Array(W * D)
  const occupied = new Uint8Array(W * D) // structures, paths, no trees
  const water = new Uint8Array(W * D)
  const plateau = new Uint8Array(W * D)

  const idx = (gx, y, gz) => gx + W * (gz + D * y)

  function set(x, y, z, id) {
    const gx = x - X0
    const gz = z - Z0
    if (gx < 0 || gx >= W || gz < 0 || gz >= D || y < 0 || y >= H) return
    vox[idx(gx, y, gz)] = id
    if (id !== B.AIR && y + 1 > colMax[gx + W * gz]) colMax[gx + W * gz] = y + 1
  }
  function get(x, y, z) {
    const gx = x - X0
    const gz = z - Z0
    if (gx < 0 || gx >= W || gz < 0 || gz >= D || y < 0 || y >= H) return B.AIR
    return vox[idx(gx, y, gz)]
  }
  const groundAt = (x, z) => {
    const gx = Math.floor(x) - X0
    const gz = Math.floor(z) - Z0
    if (gx < 0 || gx >= W || gz < 0 || gz >= D) return 10
    return ground[gx + W * gz]
  }

  const n1 = createNoise2D(11)
  const n2 = createNoise2D(23)
  const n3 = createNoise2D(37)
  const n4 = createNoise2D(51)
  const n5 = createNoise2D(77)
  const fbm = (nz, x, z, oct) => {
    let a = 1
    let f = 1
    let s = 0
    let t = 0
    for (let o = 0; o < oct; o++) {
      s += nz(x * f, z * f) * a
      t += a
      a *= 0.5
      f *= 2.03
    }
    return s / t
  }
  const ridged = (x, z, oct) => {
    let a = 1
    let f = 1
    let s = 0
    let t = 0
    for (let o = 0; o < oct; o++) {
      const v = 1 - Math.abs(n3(x * f, z * f))
      s += v * v * a
      t += a
      a *= 0.5
      f *= 2.1
    }
    return s / t
  }

  // ---------------------------------------------------------------- sites
  const rectSites = []
  const addRect = (cx, cz, w, d, top, margin = 5, pad = 2) =>
    rectSites.push({
      x0: Math.round(cx - w / 2) - pad,
      x1: Math.round(cx - w / 2) + w - 1 + pad,
      z0: Math.round(cz - d / 2) - pad,
      z1: Math.round(cz - d / 2) + d - 1 + pad,
      top,
      margin,
    })
  addRect(COTTAGE.x, COTTAGE.z, COTTAGE.w, COTTAGE.d, COTTAGE.top, 7, 3)
  for (const h of HOUSES) addRect(h.x, h.z, h.w, h.d, h.top, 5, 2)
  addRect(PORTAL.x + 0.5, PORTAL.z + 1, 12, 9, PORTAL.top, 6, 0)
  const circleSites = PROJECT_SITES.map((s) => ({ ...s, margin: 7 }))

  // ------------------------------------------------------------ heights
  report('Shaping the land', 0.04)
  const heights = new Float32Array(W * D)
  const lakeE = new Float32Array(W * D)
  const riverD = new Float32Array(W * D)
  const rivers = RIVERS.map((r) => r)

  for (let gz = 0; gz < D; gz++) {
    for (let gx = 0; gx < W; gx++) {
      const x = gx + X0 + 0.5
      const z = gz + Z0 + 0.5
      const c = gx + W * gz

      let h = 12.2 + fbm(n1, x * 0.016, z * 0.016, 4) * 4.4 + n2(x * 0.07, z * 0.07) * 0.8
      const north = smoothstep(-22, -124, z)
      h += north * (7 + fbm(n2, x * 0.012, z * 0.012, 3) * 7)
      for (const p of PEAKS) {
        const d = Math.hypot(x - p.x, z - p.z) / p.r
        if (d < 1.8) {
          const m = Math.pow(1 - d / 1.8, 1.7)
          h += p.h * m * (0.6 + 0.55 * ridged(x * 0.028 + p.x * 0.13, z * 0.028 + p.z * 0.13, 4))
        }
      }

      // rivers carve their banks and valleys
      let riverDepth = -99
      let nearest = 99
      for (const r of rivers) {
        const { d } = distToPolyline(x, z, r.pts)
        const w = r.w + n4(x * 0.05, z * 0.05) * 1.1
        if (r.valley) {
          const v = smoothstep(w + 2, w + 30, d)
          h = lerp(10.4 + Math.max(0, h - 10.4) * 0.12, h, v)
        } else {
          h = lerp(10.2, h, smoothstep(w + 1, w + 8, d))
        }
        riverDepth = Math.max(riverDepth, w - d)
        nearest = Math.min(nearest, d - w)
      }
      riverD[c] = nearest

      // lake
      const lx = (x - LAKE.x) / LAKE.rx
      const lz = (z - LAKE.z) / LAKE.rz
      const e = lx * lx + lz * lz + n1(x * 0.035, z * 0.035) * 0.16 + n2(x * 0.11, z * 0.11) * 0.05
      lakeE[c] = e
      if (e < 1.7) h = lerp(10.15, h, smoothstep(1.0, 1.7, e))

      // flattened building sites
      for (const s of rectSites) {
        const dx = Math.max(s.x0 - x + 0.5, 0, x - 0.5 - s.x1)
        const dz = Math.max(s.z0 - z + 0.5, 0, z - 0.5 - s.z1)
        const out = Math.hypot(dx, dz)
        if (out < s.margin) {
          h = lerp(h, s.top, 1 - smoothstep(0, s.margin, out))
          if (out < 1) occupied[c] = 1
        }
      }
      for (const s of circleSites) {
        const out = Math.max(0, Math.hypot(x - s.x, z - s.z) - s.r)
        if (out < s.margin) {
          h = lerp(h, s.top, 1 - smoothstep(0, s.margin, out))
          if (out < 1.5) occupied[c] = 1
        }
      }
      // experience trail corridor
      {
        const { d, t } = distToPolyline(x, z, TRAIL.pts)
        if (d < 8) {
          h = lerp(h, trailHeightAt(t), 1 - smoothstep(2.2, 8, d))
          if (d < 4) occupied[c] = 1
        }
      }

      // the plateau the girl sits on, with a real cliff edge on its north side
      {
        const ix = Math.floor(x)
        const iz = Math.floor(z)
        const P = PLATEAU
        const ragged = n5(x * 0.4, z * 0.4) > 0.35 && Math.abs(x - CHARACTER.x) > 3 ? 1 : 0
        const inLedge = ix >= P.ledge[0] && ix <= P.ledge[1] && iz >= P.ledge[2] && iz <= P.ledge[3]
        if ((ix >= P.x0 && ix <= P.x1 && iz >= P.z0 + ragged && iz <= P.z1) || inLedge) {
          h = P.top
          plateau[c] = 1
          occupied[c] = Math.hypot(x - CHARACTER.x, z - CHARACTER.z) < 5 ? 1 : occupied[c]
        } else {
          const dx = Math.max(P.x0 - x, 0, x - P.x1 - 1)
          const dzS = Math.max(0, z - P.z1 - 1)
          if (iz >= P.z0 && dx < 7) {
            h = lerp(P.top, h, smoothstep(0, 7, Math.hypot(dx, dzS)))
          }
          if (iz < P.z0 && iz > P.z0 - 9 && ix >= P.x0 - 3 && ix <= P.x1 + 3) {
            h = Math.min(h, 12.6 + n2(x * 0.3, z * 0.3) * 0.8)
          }
        }
      }

      biome[c] = 0.5 + 0.5 * fbm(n4, x * 0.02 + 40, z * 0.02 - 13, 3)
      heights[c] = h

      // water
      if (e < 1) water[c] = 1
      else if (riverDepth > 0) water[c] = 2
    }
  }

  // ------------------------------------------------------- integer tops
  const tops = new Int16Array(W * D)
  for (let c = 0; c < W * D; c++) {
    let t = Math.round(heights[c])
    if (water[c] === 1) {
      const depth = Math.sqrt(Math.max(0, 1 - lakeE[c]))
      t = Math.min(t, 9 - Math.round(depth * 6.5))
    } else if (water[c] === 2) {
      t = Math.min(t, riverD[c] < -1.6 ? 7 : 8)
    } else {
      t = Math.max(t, 10)
    }
    tops[c] = Math.max(2, Math.min(H - 12, t))
  }

  // ------------------------------------------------------------ surface
  report('Laying stone, sand and snow', 0.18)
  for (let gz = 0; gz < D; gz++) {
    for (let gx = 0; gx < W; gx++) {
      const c = gx + W * gz
      const x = gx + X0
      const z = gz + Z0
      const T = tops[c]
      let slope = 0
      if (gx > 0) slope = Math.max(slope, Math.abs(T - tops[c - 1]))
      if (gx < W - 1) slope = Math.max(slope, Math.abs(T - tops[c + 1]))
      if (gz > 0) slope = Math.max(slope, Math.abs(T - tops[c - W]))
      if (gz < D - 1) slope = Math.max(slope, Math.abs(T - tops[c + W]))
      const snowLine = 50 + n2(x * 0.06, z * 0.06) * 5
      let s
      if (plateau[c]) s = B.GRASS
      else if (water[c]) {
        s = n1(x * 0.15, z * 0.15) > 0.25 ? B.GRAVEL : lakeE[c] < 0.55 ? B.CLAY : B.SAND
      } else if (T >= snowLine && slope <= 3) s = B.SNOW
      else if (T >= snowLine + 4) s = B.SNOW
      else if (slope >= 3 || T >= 44) s = n5(x * 0.2, z * 0.2) > 0.45 ? B.GRAVEL : B.STONE
      else if (T <= 10 && (lakeE[c] < 1.2 || riverD[c] < 1.2) && n3(x * 0.12, z * 0.12) > -0.35) s = B.SAND
      else s = B.GRASS
      surf[c] = s
      ground[c] = T
      for (let y = 0; y < T; y++) {
        let id
        if (y === T - 1) id = s
        else if (y >= T - 4) {
          if (s === B.GRASS) id = B.DIRT
          else if (s === B.SNOW) id = y >= T - 2 ? B.SNOW : B.STONE
          else if (s === B.SAND) id = B.SAND
          else id = B.STONE
        } else id = B.STONE
        vox[idx(gx, y, gz)] = id
      }
      colMax[c] = T
    }
  }

  // --------------------------------------------------------------- paths
  const paths = [
    { pts: [[COTTAGE.x, COTTAGE.z - 4], [COTTAGE.x, COTTAGE.z - 9]], w: 1.1 },
    {
      pts: [
        [COTTAGE.x - 1, COTTAGE.z + 4],
        [2, 66],
        [-14, 70],
        [-30, 59],
        [-44, 50],
      ],
      w: 1.0,
    },
    { pts: TRAIL.pts, w: 1.4 },
    {
      pts: [
        [-64, 40],
        [-74, 30],
        [-80, 19],
        [-88, 6],
        [-86, -6],
        [-80, -22],
        [-72, -34],
      ],
      w: 1.1,
    },
    {
      pts: [
        [38, 47],
        [52, 40],
        [62, 40],
        [74, 22],
      ],
      w: 0.9,
    },
  ]
  for (let gz = 0; gz < D; gz++) {
    for (let gx = 0; gx < W; gx++) {
      const c = gx + W * gz
      if (water[c] || surf[c] !== B.GRASS) continue
      const x = gx + X0 + 0.5
      const z = gz + Z0 + 0.5
      for (const p of paths) {
        const { d } = distToPolyline(x, z, p.pts)
        if (d < p.w + n2(x * 0.5, z * 0.5) * 0.35) {
          vox[idx(gx, ground[c] - 1, gz)] = B.PATH
          surf[c] = B.PATH
          occupied[c] = 1
          break
        }
      }
    }
  }

  // ---------------------------------------------------------- structures
  report('Building the village', 0.3)
  const meta = { chimneys: [], towers: [], lanterns: [], signs: [], spool: null, forge: null, portal: null }

  function fill(x0, y0, z0, x1, y1, z1, id) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, id)
  }

  function house(cx, cz, w, d, base, o = {}) {
    const x0 = Math.round(cx - w / 2)
    const z0 = Math.round(cz - d / 2)
    const x1 = x0 + w - 1
    const z1 = z0 + d - 1
    const wallH = o.wallH || 4
    const wall = o.wall || B.PLANKS
    const corner = o.corner || B.LOG
    const roof = o.roof || B.ROOF
    // foundation + floor; clear interior and the air above the site
    fill(x0 - 1, base - 2, z0 - 1, x1 + 1, base - 1, z1 + 1, B.COBBLE)
    fill(x0, base, z0, x1, base, z1, B.COBBLE)
    fill(x0 - 1, base + 1, z0 - 1, x1 + 1, base + wallH + Math.ceil(d / 2) + 3, z1 + 1, B.AIR)
    for (let y = base + 1; y <= base + wallH; y++) {
      for (let x = x0; x <= x1; x++) {
        set(x, y, z0, wall)
        set(x, y, z1, wall)
      }
      for (let z = z0; z <= z1; z++) {
        set(x0, y, z, wall)
        set(x1, y, z, wall)
      }
      set(x0, y, z0, corner)
      set(x1, y, z0, corner)
      set(x0, y, z1, corner)
      set(x1, y, z1, corner)
    }
    // timber bands
    const bands = o.bands || [base + wallH]
    for (const by of bands) {
      for (let x = x0; x <= x1; x++) {
        set(x, by, z0, B.DARK_PLANKS)
        set(x, by, z1, B.DARK_PLANKS)
      }
      for (let z = z0; z <= z1; z++) {
        set(x0, by, z, B.DARK_PLANKS)
        set(x1, by, z, B.DARK_PLANKS)
      }
    }
    // windows
    const rows = o.windowRows || [base + 2]
    for (const wy of rows) {
      for (let x = x0 + 2; x <= x1 - 2; x += 2) {
        set(x, wy, z0, B.WINDOW)
        set(x, wy, z1, B.WINDOW)
      }
      const zm = Math.round((z0 + z1) / 2)
      set(x0, wy, zm, B.WINDOW)
      set(x1, wy, zm, B.WINDOW)
    }
    // door
    const xm = Math.round((x0 + x1) / 2)
    const doorZ = o.door === 'n' ? z0 : z1
    set(xm, base + 1, doorZ, B.DARK_PLANKS)
    set(xm, base + 2, doorZ, B.DARK_PLANKS)
    // gable roof, ridge along x, stepped and solid
    const half = Math.ceil((d + 2) / 2)
    for (let k = 0; k <= half; k++) {
      const y = base + wallH + 1 + k
      const zA = z0 - 1 + k
      const zB = z1 + 1 - k
      if (zA > zB) break
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        set(x, y, zA, roof)
        set(x, y, zB, roof)
        if (zA + 1 <= zB - 1) {
          set(x, y, zA + 1, roof)
          set(x, y, zB - 1, roof)
        }
      }
      for (let z = zA + 2; z <= zB - 2; z++) {
        set(x0, y, z, wall)
        set(x1, y, z, wall)
      }
      if (zB - zA >= 6 && k === 1) {
        const zm = Math.round((z0 + z1) / 2)
        set(x0, y + 1, zm, B.WINDOW)
        set(x1, y + 1, zm, B.WINDOW)
      }
    }
    // chimney
    if (o.chimney !== false) {
      const chx = x1 - 1
      const chz = z0 + 1
      const chTop = base + wallH + half + 2
      fill(chx, base + 1, chz, chx, chTop, chz, B.COBBLE)
      meta.chimneys.push([chx + 0.5, chTop + 1, chz + 0.5])
    }
    return { x0, x1, z0, z1 }
  }

  // the cottage (About)
  house(COTTAGE.x, COTTAGE.z, COTTAGE.w, COTTAGE.d, COTTAGE.top, {
    wallH: 6,
    bands: [COTTAGE.top + 4, COTTAGE.top + 6],
    windowRows: [COTTAGE.top + 2, COTTAGE.top + 5],
    door: 'n',
  })
  // flower boxes under the cottage's ground floor windows
  for (let x = Math.round(COTTAGE.x - COTTAGE.w / 2) + 2; x <= Math.round(COTTAGE.x - COTTAGE.w / 2) + COTTAGE.w - 3; x += 2) {
    set(x, COTTAGE.top + 1, Math.round(COTTAGE.z - COTTAGE.d / 2) + COTTAGE.d, B.DARK_PLANKS)
  }
  // pier
  const pierEnd = Math.round(COTTAGE.z - COTTAGE.d / 2) - 2
  for (let z = pierEnd - 11; z <= pierEnd; z++) {
    for (let x = COTTAGE.x - 1; x <= COTTAGE.x + 1; x++) {
      set(x, 9, z, B.PLANKS)
      for (let y = 10; y < 13; y++) if (get(x, y, z) !== B.AIR && z < pierEnd - 1) set(x, y, z, B.AIR)
    }
    if (z % 3 === 1) {
      for (let y = groundAt(COTTAGE.x - 1, z); y < 9; y++) {
        set(COTTAGE.x - 2, y, z, B.LOG)
        set(COTTAGE.x + 2, y, z, B.LOG)
      }
    }
  }
  for (const h of HOUSES) {
    house(h.x, h.z, h.w, h.d, h.top, { wallH: 4, door: 's', chimney: h.w >= 6 })
  }

  // --------------------------------------------- project structures
  const site = (id) => PROJECT_SITES.find((s) => s.id === id)

  // Raftis: five replica towers around a plaza, the leader taller
  {
    const s = site('raftis')
    for (let dz = -10; dz <= 10; dz++)
      for (let dx = -10; dx <= 10; dx++) {
        const r = Math.hypot(dx, dz)
        if (r <= 9.5) set(s.x + dx, s.top - 1, s.z + dz, r > 8.4 ? B.MOSSY : B.BRICK)
      }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI * 0.1
      const tx = Math.round(s.x + Math.cos(a) * 6)
      const tz = Math.round(s.z + Math.sin(a) * 6)
      const leader = i === 0
      const th = leader ? 11 : 7 + (i % 2)
      fill(tx - 1, s.top, tz - 1, tx + 1, s.top + th - 1, tz + 1, B.BRICK)
      set(tx - 1, s.top, tz - 1, B.COBBLE)
      set(tx + 1, s.top, tz + 1, B.COBBLE)
      for (let y = s.top + 2; y < s.top + th - 1; y += 3) {
        set(tx, y, tz - 1, B.CRYSTAL)
        set(tx, y, tz + 1, B.CRYSTAL)
        set(tx - 1, y, tz, B.CRYSTAL)
        set(tx + 1, y, tz, B.CRYSTAL)
      }
      set(tx, s.top + th, tz, leader ? B.GLOWGOLD : B.CRYSTAL)
      if (leader) {
        set(tx - 1, s.top + th, tz, B.GOLD)
        set(tx + 1, s.top + th, tz, B.GOLD)
        set(tx, s.top + th, tz - 1, B.GOLD)
        set(tx, s.top + th, tz + 1, B.GOLD)
      }
      meta.towers.push([tx + 0.5, s.top + th + 0.5, tz + 0.5, leader ? 1 : 0])
    }
    fill(s.x, s.top, s.z, s.x, s.top + 1, s.z, B.BASALT)
    set(s.x, s.top + 2, s.z, B.CRYSTAL)
  }

  // CRDTdb: a white archive with columns, books inside, gold seal on top
  {
    const s = site('crdtdb')
    const x0 = s.x - 5
    const x1 = s.x + 4
    const z0 = s.z - 4
    const z1 = s.z + 4
    fill(x0 - 1, s.top - 1, z0 - 1, x1 + 3, s.top - 1, z1 + 1, B.QUARTZ)
    fill(x0, s.top, z0, x1 + 2, s.top + 7, z1, B.AIR)
    fill(x0, s.top, z0, x1, s.top, z1, B.QUARTZ)
    for (let y = s.top + 1; y <= s.top + 5; y++) {
      for (let z = z0; z <= z1; z++) {
        set(x0, y, z, B.QUARTZ)
        set(x0 + 1, y, z, z === z0 || z === z1 ? B.QUARTZ : B.BOOKS)
      }
      for (let x = x0; x <= x1; x++) {
        set(x, y, z0, (x - x0) % 3 === 1 && y === s.top + 3 ? B.WINDOW : B.QUARTZ)
        set(x, y, z1, (x - x0) % 3 === 1 && y === s.top + 3 ? B.WINDOW : B.QUARTZ)
      }
      // open colonnade facing the lake (east)
      for (let z = z0; z <= z1; z += 2) set(x1 + 2, y, z, B.QUARTZ)
    }
    for (let z = z0 + 1; z <= z1 - 1; z++) {
      set(x0 + 2, s.top + 1, z, B.BOOKS)
      set(x0 + 2, s.top + 2, z, B.BOOKS)
    }
    set(s.x, s.top + 1, s.z, B.DARK_PLANKS) // lectern
    set(s.x + 1, s.top + 1, s.z, B.LANTERN)
    fill(x0 - 1, s.top + 6, z0 - 1, x1 + 3, s.top + 6, z1 + 1, B.QUARTZ)
    for (let x = x0 - 1; x <= x1 + 3; x++) {
      set(x, s.top + 6, z0 - 1, B.GOLD)
      set(x, s.top + 6, z1 + 1, B.GOLD)
    }
    fill(x0 + 1, s.top + 7, z0 + 1, x1 + 1, s.top + 7, z1 - 1, B.QUARTZ)
    fill(s.x - 1, s.top + 8, s.z - 1, s.x + 1, s.top + 8, s.z + 1, B.QUARTZ)
    set(s.x, s.top + 9, s.z, B.GLOWGOLD)
  }

  // Vela: a shop with a striped awning and crates ready to ship
  {
    const s = site('vela')
    house(s.x - 1, s.z, 7, 6, s.top, { wallH: 4, door: 'n', chimney: false, wall: B.PLANKS })
    const x1 = Math.round(s.x - 1 - 3.5) + 6
    for (let z = s.z - 4; z <= s.z + 4; z++) {
      const id = (z & 1) === 0 ? B.CLOTH_RED : B.CLOTH_WHITE
      set(x1 + 1, s.top + 4, z, id)
      set(x1 + 2, s.top + 3, z, id)
    }
    for (let z = s.z - 2; z <= s.z + 2; z++) set(x1 + 1, s.top + 1, z, B.DARK_PLANKS)
    // crates and barrels
    const crates = [
      [x1 + 2, s.z + 4],
      [x1 + 3, s.z + 4],
      [x1 + 2, s.z + 3],
      [x1 + 3, s.z - 4],
    ]
    for (const [cx, cz] of crates) set(cx, s.top, cz, B.DARK_PLANKS)
    set(x1 + 2, s.top + 1, s.z + 4, B.PLANKS)
    set(x1 + 3, s.top, s.z - 3, B.LOG)
    set(x1 + 3, s.top + 1, s.z - 3, B.LOG)
    set(x1 + 1, s.top + 2, s.z, B.LANTERN)
  }

  // Extrusion monitor: a stone workshop with a glowing forge, an extruder and
  // a live dashboard out front; the turning cable spool is a prop
  {
    const s = site('extrusion')
    const x0 = s.x - 3
    const x1 = s.x + 3
    const z0 = s.z - 3
    const z1 = s.z + 3
    fill(x0, s.top - 1, z0, x1 + 2, s.top - 1, z1, B.BRICK)
    fill(x0, s.top, z0, x1 + 2, s.top + 8, z1, B.AIR)
    for (let y = s.top; y <= s.top + 4; y++) {
      for (let x = x0; x <= x1; x++) {
        set(x, y, z0, B.BRICK)
        set(x, y, z1, B.BRICK)
      }
      for (let z = z0; z <= z1; z++) set(x0, y, z, B.BRICK)
      set(x1, y, z0, B.COBBLE)
      set(x1, y, z1, B.COBBLE)
    }
    set(x0 + 2, s.top + 2, z0, B.WINDOW)
    set(x0 + 4, s.top + 2, z1, B.WINDOW)
    fill(x0 - 1, s.top + 5, z0 - 1, x1 + 1, s.top + 5, z1 + 1, B.DARK_PLANKS)
    fill(x0, s.top + 6, z0, x1, s.top + 6, z1, B.ROOF)
    fill(x0 + 1, s.top + 7, z0 + 1, x1 - 1, s.top + 7, z1 - 1, B.ROOF)
    // forge at the back wall
    fill(x0 + 1, s.top, s.z - 1, x0 + 1, s.top + 1, s.z + 1, B.BRICK)
    set(x0 + 1, s.top + 1, s.z, B.FORGE)
    set(x0 + 2, s.top, s.z, B.FORGE)
    fill(x0 + 1, s.top + 2, s.z, x0 + 1, s.top + 10, s.z, B.BRICK)
    meta.chimneys.push([x0 + 1.5, s.top + 11, s.z + 0.5])
    set(x0 + 4, s.top, s.z, B.BASALT) // anvil
    set(x0 + 4, s.top + 1, s.z, B.BASALT)
    meta.forge = [x0 + 2.5, s.top + 1.5, s.z + 0.5]
    // extruder head on its machine bed, and the dashboard that watches it
    fill(x1 + 1, s.top, s.z, x1 + 3, s.top, s.z, B.BASALT)
    set(x1 + 1, s.top + 1, s.z, B.GOLD)
    set(x1 + 1, s.top, s.z - 2, B.DARK_PLANKS)
    set(x1 + 1, s.top + 1, s.z - 2, B.CRYSTAL)
    meta.spool = [x1 + 6.5, s.top + 1.3, s.z + 0.5]
    meta.die = [x1 + 1.5, s.top + 1.5, s.z + 0.5]
  }

  // ---------------------------------------------------------- portal
  {
    const p = PORTAL
    const x0 = p.x - Math.floor(p.w / 2) - 1
    const x1 = x0 + p.w + 1
    const z = p.z
    fill(x0 - 2, p.top - 1, z - 2, x1 + 2, p.top - 1, z + 4, B.BRICK)
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      set(x, p.top - 1, z + 4, B.MOSSY)
      set(x, p.top - 1, z - 2, B.MOSSY)
    }
    fill(x0 - 2, p.top, z - 2, x1 + 2, p.top + p.h + 5, z + 4, B.AIR)
    for (let y = p.top; y <= p.top + p.h + 1; y++) {
      set(x0, y, z, (y + x0) % 3 === 0 ? B.MOSSY : B.BASALT)
      set(x1, y, z, (y + x1) % 3 === 0 ? B.MOSSY : B.BASALT)
    }
    for (let x = x0; x <= x1; x++) {
      set(x, p.top, z, B.BASALT)
      set(x, p.top + p.h + 1, z, B.BASALT)
    }
    for (let x = x0 + 1; x <= x1 - 1; x++) set(x, p.top + p.h + 2, z, B.BRICK)
    set(x0, p.top + p.h + 2, z, B.GOLD)
    set(x1, p.top + p.h + 2, z, B.GOLD)
    set(Math.floor((x0 + x1) / 2), p.top + p.h + 3, z, B.GLOWGOLD)
    set(Math.ceil((x0 + x1) / 2), p.top + p.h + 3, z, B.GLOWGOLD)
    meta.portal = {
      x: (x0 + x1 + 1) / 2,
      y: p.top + 1 + p.h / 2,
      z: z + 0.5,
      w: p.w,
      h: p.h,
    }
  }

  // ---------------------------------------------------------- lanterns
  for (const l of LANTERNS) {
    const lx = Math.floor(l.x)
    const lz = Math.floor(l.z)
    let base = groundAt(lx, lz)
    for (let i = 0; i < l.pillar; i++) set(lx, base + i, lz, i === l.pillar - 1 ? B.MOSSY : B.COBBLE)
    base += l.pillar
    meta.lanterns.push([lx + 0.5, base, lz + 0.5, l.light ? 1 : 0])
    const c = lx - X0 + W * (lz - Z0)
    if (c >= 0 && c < W * D) occupied[c] = 1
  }

  // signs: posts are props, but mark ground so no tree grows through
  for (const s of SIGNS) {
    const sp = signPlacement(s)
    const top = groundAt(sp.x, sp.z)
    meta.signs.push([sp.x, top, sp.z, sp.rot])
  }

  // ---------------------------------------------------------------- trees
  report('Growing forests', 0.42)
  const rnd = mulberry32(99)

  function leafBlob(cx, cy, cz, r, id, rr) {
    const R = Math.ceil(r)
    for (let dy = -R; dy <= R; dy++)
      for (let dz = -R; dz <= R; dz++)
        for (let dx = -R; dx <= R; dx++) {
          const d2 = dx * dx + dy * dy * 1.35 + dz * dz
          if (d2 > r * r) continue
          if (d2 > (r - 1) * (r - 1) && rr() < 0.22) continue
          if (get(cx + dx, cy + dy, cz + dz) === B.AIR) set(cx + dx, cy + dy, cz + dz, id)
        }
  }
  function oak(x, z, base, rr, big = 0) {
    const th = big ? 12 + Math.floor(rr() * 4) : 4 + Math.floor(rr() * 3)
    const leaf = rr() < 0.5 ? B.LEAVES : B.LEAVES_LIGHT
    const wTrunk = big ? 2 : 1
    for (let y = base; y < base + th; y++)
      for (let dx = 0; dx < wTrunk; dx++) for (let dz = 0; dz < wTrunk; dz++) set(x + dx, y, z + dz, B.LOG)
    if (big) {
      // a few branches and several canopy blobs
      const blobs = [
        [0, th, 0, 5.4],
        [-4, th - 2, -2, 4.2],
        [4, th - 1, 2, 4.4],
        [1, th + 2, -3, 3.8],
        [-2, th + 1, 4, 4],
      ]
      for (const [bx, by, bz, br] of blobs) {
        const steps = Math.max(Math.abs(bx), Math.abs(bz))
        for (let i = 1; i <= steps; i++) {
          set(x + Math.round((bx * i) / steps), base + th - 3 + Math.round(((by - th + 3) * i) / steps), z + Math.round((bz * i) / steps), B.LOG)
        }
        leafBlob(x + bx, base + by, z + bz, br, leaf, rr)
      }
    } else {
      leafBlob(x, base + th, z, 2.3 + rr() * 1.1, leaf, rr)
    }
  }
  function blossom(x, z, base, rr) {
    const th = 3 + Math.floor(rr() * 2)
    for (let y = base; y < base + th; y++) set(x, y, z, B.LOG)
    leafBlob(x, base + th, z, 2.2 + rr() * 0.6, B.BLOSSOM, rr)
  }
  function spruce(x, z, base, rr) {
    const th = 7 + Math.floor(rr() * 4)
    for (let y = base; y < base + th; y++) set(x, y, z, B.SPRUCE_LOG)
    for (let y = base + 2; y <= base + th; y++) {
      const k = base + th - y
      const r = Math.min(3, Math.floor((k + 1) * 0.45) + (k % 2))
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dz * dz > r * r + 0.6) continue
          if (get(x + dx, y, z + dz) === B.AIR) set(x + dx, y, z + dz, B.SPRUCE_LEAVES)
        }
    }
    set(x, base + th, z, B.SPRUCE_LEAVES)
    set(x, base + th + 1, z, B.SPRUCE_LEAVES)
  }

  // framing trees for the hero shot
  oak(5, 83, groundAt(5, 83), mulberry32(5), 1)
  oak(41, 77, groundAt(41, 77), mulberry32(8), 1)

  const camX = HERO.pos[0]
  const camZ = HERO.pos[2]
  const viewDir = Math.atan2(HERO.target[0] - camX, HERO.target[2] - camZ)
  const step = 5
  for (let gz = 2; gz < D - 2; gz += step) {
    for (let gx = 2; gx < W - 2; gx += step) {
      const ox = gx + Math.floor(rnd() * step)
      const oz = gz + Math.floor(rnd() * step)
      if (ox >= W - 2 || oz >= D - 2) continue
      const c = ox + W * oz
      if (water[c] || occupied[c] || surf[c] !== B.GRASS && surf[c] !== B.STONE && surf[c] !== B.SNOW) continue
      const x = ox + X0
      const z = oz + Z0
      const T = ground[c]
      if (surf[c] !== B.GRASS && (T < 30 || T > 46)) continue
      if (surf[c] === B.SNOW) continue
      // keep clear of every site and the hero view
      let blocked = false
      for (let dz = -3; dz <= 3 && !blocked; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          const cc = c + dx + W * dz
          if (cc >= 0 && cc < W * D && occupied[cc]) {
            blocked = true
            break
          }
        }
      if (blocked) continue
      const dCam = Math.hypot(x - camX, z - camZ)
      if (dCam < 26) continue
      const ang = Math.atan2(x - camX, z - camZ) - viewDir
      const off = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)))
      if (off < 0.26 && dCam < 130) continue
      const inView = off < 0.42 && dCam < 110
      const forest = fbm(n4, x * 0.022, z * 0.022, 3)
      let p = forest > 0.02 ? 0.85 : 0.16
      if (lakeE[c] < 1.45) p *= 0.4
      if (T > 40) p *= 0.5
      if (inView) p *= 0.18
      if (rnd() > p) continue
      const rr = mulberry32(ox * 7919 + oz * 104729)
      if (T > 27) spruce(x, z, T, rr)
      else if (rr() < 0.07) blossom(x, z, T, rr)
      else oak(x, z, T, rr)
    }
  }
  // a few low bushes on the meadows
  for (let i = 0; i < 260; i++) {
    const gx = Math.floor(rnd() * W)
    const gz = Math.floor(rnd() * D)
    const c = gx + W * gz
    if (water[c] || occupied[c] || surf[c] !== B.GRASS) continue
    const x = gx + X0
    const z = gz + Z0
    if (Math.hypot(x - camX, z - camZ) < 8) continue
    const T = ground[c]
    set(x, T, z, B.LEAVES)
    if (rnd() < 0.5) set(x + 1, T, z, B.LEAVES_LIGHT)
    if (rnd() < 0.3) set(x, T + 1, z, B.LEAVES)
  }

  // ---------------------------------------------------------- foliage lists
  report('Planting flowers', 0.52)
  const grass = []
  const flowers = []
  const focus = [
    [CHARACTER.x, CHARACTER.z, 40, 0.95, 0.75],
    [COTTAGE.x, COTTAGE.z, 22, 0.7, 0.4],
    ...PROJECT_SITES.map((s) => [s.x, s.z, 18, 0.6, 0.25]),
    [TRAIL.pts[2][0], TRAIL.pts[2][1], 30, 0.6, 0.3],
    [PORTAL.x, PORTAL.z, 16, 0.7, 0.45],
  ]
  for (let gz = 0; gz < D; gz++) {
    for (let gx = 0; gx < W; gx++) {
      const c = gx + W * gz
      if (surf[c] !== B.GRASS || water[c]) continue
      const T = ground[c]
      if (colMax[c] > T) continue // something sits on top
      const x = gx + X0
      const z = gz + Z0
      const dc = Math.hypot(x + 0.5 - camX, z + 0.5 - camZ)
      if (dc < 4.5) continue
      const near = dc < 9
      if (Math.abs(x + 0.5 - CHARACTER.x) < 1.6 && z + 0.5 > CHARACTER.z - 0.5 && z + 0.5 < camZ) continue
      let pg = 0.12
      let pf = 0.01
      for (const [fx, fz, r, g, f] of focus) {
        const d = Math.hypot(x - fx, z - fz)
        if (d < r) {
          const k = 1 - d / r
          pg = Math.max(pg, g * (0.4 + 0.6 * k))
          pf = Math.max(pf, f * k)
        }
      }
      const patch = n1(x * 0.11 + 9, z * 0.11 - 4)
      if (patch > 0.25) pf *= 2.2
      else pf *= 0.35
      const r1 = hash3(x, T, z)
      const r2 = hash3(z, x, T + 7)
      if (r1 < pg * (near ? 0.35 : 1) && grass.length < 22000 * 5) {
        grass.push(x + 0.2 + r2 * 0.6, T, z + 0.2 + hash3(x + 3, z, 1) * 0.6, r2 * Math.PI, 0.7 + hash3(z, 9, x) * 0.6)
      }
      if (r2 < pf && flowers.length < 5000 * 6) {
        const pick = hash3(x * 3, z * 5, 2)
        const kind = patch > 0.55 ? (pick < 0.75 ? 0 : 1) : pick < 0.45 ? 0 : pick < 0.6 ? 2 : pick < 0.75 ? 3 : pick < 0.88 ? 4 : 5
        flowers.push(x + 0.25 + hash3(x, z, 4) * 0.5, T, z + 0.25 + hash3(z, x, 5) * 0.5, r1 * 6.28, 0.8 + r1 * 0.5, kind)
      }
    }
  }

  // ------------------------------------------------------------- meshing
  report('Carving the voxels', 0.58)
  const chunks = mesh(vox, colMax, biome, report)

  report('Lighting lanterns', 0.97)
  return {
    chunks,
    ground,
    colMax,
    grass: new Float32Array(grass),
    flowers: new Float32Array(flowers),
    meta,
  }
}

// --------------------------------------------------------------- mesher

const DIRS = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], face: 1 },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], face: 1 },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], face: 0 },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], face: 2 },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], face: 1 },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], face: 1 },
]
const AO = [0.5, 0.67, 0.84, 1.0]
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
]

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}
function hexLinear(hex) {
  return [srgbToLinear(((hex >> 16) & 255) / 255), srgbToLinear(((hex >> 8) & 255) / 255), srgbToLinear((hex & 255) / 255)]
}

function buildColorTable() {
  const table = {}
  for (const id in PALETTE) {
    const p = PALETTE[id]
    table[id] = {
      top: hexLinear(p.top),
      side: hexLinear(p.side ?? p.top),
      bottom: hexLinear(p.bottom ?? p.side ?? p.top),
      j: p.j,
      books: !!p.books,
    }
  }
  return table
}

function mesh(vox, colMax, biome, report) {
  const colors = buildColorTable()
  const books = BOOK_COLORS.map(hexLinear)
  const grassDry = hexLinear(0x86a43e)
  const grassLush = hexLinear(0x3f8a34)
  const idx = (gx, y, gz) => gx + W * (gz + D * y)
  const solid = (gx, y, gz) => {
    if (y < 0) return 1
    if (y >= H) return 0
    if (gx < 0 || gx >= W || gz < 0 || gz >= D) return 1
    return vox[idx(gx, y, gz)] !== 0 ? 1 : 0
  }

  const out = []
  const nCx = Math.ceil(W / CHUNK)
  const nCz = Math.ceil(D / CHUNK)
  let done = 0
  for (let cz = 0; cz < nCz; cz++) {
    for (let cx = 0; cx < nCx; cx++) {
      const gx0 = cx * CHUNK
      const gz0 = cz * CHUNK
      const gx1 = Math.min(W, gx0 + CHUNK)
      const gz1 = Math.min(D, gz0 + CHUNK)
      let maxY = 0
      for (let gz = gz0; gz < gz1; gz++) for (let gx = gx0; gx < gx1; gx++) maxY = Math.max(maxY, colMax[gx + W * gz])

      const parts = [
        { pos: [], nor: [], col: [], ind: [], n: 0 },
        { pos: [], nor: [], col: [], ind: [], n: 0 },
      ]
      for (let y = 0; y < maxY; y++) {
        for (let gz = gz0; gz < gz1; gz++) {
          for (let gx = gx0; gx < gx1; gx++) {
            const id = vox[idx(gx, y, gz)]
            if (id === 0) continue
            const em = id >= EMISSIVE_START ? 1 : 0
            const P = parts[em]
            const ct = colors[id]
            const jit = 1 + (hash3(gx, y, gz) - 0.5) * 2 * ct.j
            for (let f = 0; f < 6; f++) {
              const d = DIRS[f]
              const [nx, ny, nz] = d.n
              if (solid(gx + nx, y + ny, gz + nz)) continue
              let base = d.face === 0 ? ct.top : d.face === 2 ? ct.bottom : ct.side
              if (id === 1 && d.face === 0) {
                const b = biome[gx + W * gz]
                const t = Math.max(0, Math.min(1, (b - 0.3) * 1.6))
                base = [
                  base[0] * 0.55 + (grassLush[0] * (1 - t) + grassDry[0] * t) * 0.45,
                  base[1] * 0.55 + (grassLush[1] * (1 - t) + grassDry[1] * t) * 0.45,
                  base[2] * 0.55 + (grassLush[2] * (1 - t) + grassDry[2] * t) * 0.45,
                ]
              }
              if (ct.books && d.face === 1) base = books[Math.floor(hash3(gx, y * 3, gz) * books.length)]
              const ox = gx - gx0 + (nx > 0 ? 1 : 0)
              const oy = y + (ny > 0 ? 1 : 0)
              const oz = gz - gz0 + (nz > 0 ? 1 : 0)
              const ao = [3, 3, 3, 3]
              for (let k = 0; k < 4; k++) {
                const [a, b] = CORNERS[k]
                if (!em) {
                  const su = a ? 1 : -1
                  const sv = b ? 1 : -1
                  const bx = gx + nx
                  const by = y + ny
                  const bz = gz + nz
                  const s1 = solid(bx + d.u[0] * su, by + d.u[1] * su, bz + d.u[2] * su)
                  const s2 = solid(bx + d.v[0] * sv, by + d.v[1] * sv, bz + d.v[2] * sv)
                  const cc = solid(bx + d.u[0] * su + d.v[0] * sv, by + d.u[1] * su + d.v[1] * sv, bz + d.u[2] * su + d.v[2] * sv)
                  ao[k] = s1 && s2 ? 0 : 3 - (s1 + s2 + cc)
                }
                P.pos.push(ox + d.u[0] * a + d.v[0] * b, oy + d.u[1] * a + d.v[1] * b, oz + d.u[2] * a + d.v[2] * b)
                P.nor.push(nx * 127, ny * 127, nz * 127)
                const shade = AO[ao[k]] * jit
                P.col.push(
                  Math.min(65535, base[0] * shade * 65535),
                  Math.min(65535, base[1] * shade * 65535),
                  Math.min(65535, base[2] * shade * 65535),
                )
              }
              const i0 = P.n
              if (ao[0] + ao[2] < ao[1] + ao[3]) {
                P.ind.push(i0 + 1, i0 + 2, i0 + 3, i0 + 1, i0 + 3, i0)
              } else {
                P.ind.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3)
              }
              P.n += 4
            }
          }
        }
      }
      const pack = (P) =>
        P.n === 0
          ? null
          : {
              position: new Uint8Array(P.pos),
              normal: new Int8Array(P.nor),
              color: new Uint16Array(P.col),
              index: P.n > 65535 ? new Uint32Array(P.ind) : new Uint16Array(P.ind),
            }
      out.push({ x: gx0 + X0, z: gz0 + Z0, solid: pack(parts[0]), glow: pack(parts[1]) })
      done++
      report('Carving the voxels', 0.58 + 0.38 * (done / (nCx * nCz)))
    }
  }
  return out
}
