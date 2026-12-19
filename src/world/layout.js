// Shared world layout. The worker builds the voxels from it and the scene
// places cameras, lights and props from it. Coordinates are world units
// (1 unit = 1 block). x runs west→east, z runs north→south (the hero camera
// looks north, toward -z), y is up.

export const WORLD = {
  W: 336, // x extent
  D: 256, // z extent
  H: 96, // y extent
  X0: -168, // world x of grid column 0
  Z0: -128, // world z of grid row 0
  WATER: 9.62, // water surface height
  CHUNK: 48,
}

export const LAKE = { x: 0, z: 0, rx: 62, rz: 42 }

export const RIVERS = [
  {
    // north river climbing the valley between the two big peaks
    w: 4.2,
    pts: [
      [8, -36],
      [16, -58],
      [27, -80],
      [31, -102],
      [28, -132],
    ],
    valley: true,
  },
  {
    // south-west river winding off toward the left edge
    w: 3.6,
    pts: [
      [-40, 30],
      [-52, 54],
      [-80, 70],
      [-120, 76],
      [-172, 82],
    ],
  },
]

export const PEAKS = [
  { x: 84, z: -108, h: 76, r: 58 },
  { x: 146, z: -86, h: 54, r: 44 },
  { x: -28, z: -122, h: 42, r: 46 },
  { x: -96, z: -110, h: 44, r: 44 },
  { x: -154, z: -84, h: 40, r: 40 },
  { x: 172, z: -36, h: 30, r: 40 },
  { x: -172, z: -26, h: 26, r: 34 },
  { x: 30, z: -134, h: 46, r: 30 },
]

// The girl sitting on the cliff edge, looking north over the lake.
export const CHARACTER = { x: 24.5, top: 17, z: 90.4 }

// Plateau she sits on: cells x0..x1, z0..z1 (inclusive) at height `top`,
// with a small ledge sticking out north for the lantern.
export const PLATEAU = { x0: 15, x1: 32, z0: 90, z1: 110, top: 17, ledge: [26, 28, 87, 89] }

export const HERO = {
  pos: [22.4, 18.85, 96.3],
  target: [15, 15.2, 0],
  fov: 45,
}

// Flattened building sites: x,z centre, half sizes, top height of the ground.
export const COTTAGE = { x: 8, z: 51, w: 9, d: 7, top: 11 }

export const HOUSES = [
  { x: -14, z: 66, w: 6, d: 5, top: 12 },
  { x: -30, z: 54, w: 5, d: 5, top: 11 },
  { x: 54, z: 50, w: 6, d: 5, top: 12 },
  { x: 74, z: 26, w: 6, d: 5, top: 12 },
  { x: 62, z: 44, w: 5, d: 4, top: 12 },
]

export const PROJECT_SITES = [
  { id: 'raftis', x: -72, z: -34, top: 12, r: 11 },
  { id: 'crdtdb', x: -86, z: -6, top: 12, r: 9 },
  { id: 'extrusion', x: -80, z: 19, top: 11, r: 8 },
  { id: 'vela', x: -64, z: 40, top: 11, r: 8 },
]

export const TRAIL = {
  pts: [
    [44, -24],
    [56, -38],
    [68, -50],
    [80, -60],
    [88, -66],
  ],
  tops: [11, 12, 14, 16, 18],
}

// One signpost per experience entry, spread along the trail.
export const SIGNS = [
  { t: 0.15, side: 1 },
  { t: 0.45, side: -1 },
  { t: 0.75, side: 1 },
]

export const PORTAL = { x: 90, z: -72, top: 18, w: 4, h: 6 }

// Lanterns as [x, z, height offset above ground, point light?]
export const LANTERNS = [
  { x: 27.5, z: 87.5, pillar: 1, light: true },
  { x: 5.5, z: 46.5, pillar: 1, light: true },
  { x: 14.5, z: 56.5, pillar: 1, light: false },
  { x: 49.5, z: -30.5, pillar: 1, light: false },
  { x: 74.5, z: -54.5, pillar: 1, light: true },
  { x: 86.5, z: -68.5, pillar: 2, light: false },
  { x: 94.5, z: -68.5, pillar: 2, light: false },
  { x: -64.5, z: -24.5, pillar: 1, light: false },
  { x: -72.5, z: 30.5, pillar: 1, light: true },
  { x: -18.5, z: 72.5, pillar: 1, light: false },
]

// ---------- helpers shared by worker and scene ----------

export function polylinePoint(pts, t) {
  // point at fraction t along a polyline by length
  let total = 0
  const lens = []
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    lens.push(l)
    total += l
  }
  let d = t * total
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = Math.min(1, d / lens[i])
      return {
        x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
        z: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
        i,
        f,
        dx: (pts[i + 1][0] - pts[i][0]) / lens[i],
        dz: (pts[i + 1][1] - pts[i][1]) / lens[i],
      }
    }
    d -= lens[i]
  }
  return null
}

export function trailHeightAt(t) {
  const n = TRAIL.tops.length - 1
  const f = Math.max(0, Math.min(1, t)) * n
  const i = Math.min(n - 1, Math.floor(f))
  return TRAIL.tops[i] + (TRAIL.tops[i + 1] - TRAIL.tops[i]) * (f - i)
}

export function signPlacement(sign) {
  const p = polylinePoint(TRAIL.pts, sign.t)
  // offset perpendicular to the trail
  const nx = -p.dz
  const nz = p.dx
  return {
    x: Math.round(p.x + nx * 2.6 * sign.side) + 0.5,
    z: Math.round(p.z + nz * 2.6 * sign.side) + 0.5,
    // face the trail
    rot: Math.atan2(-nx * sign.side, -nz * sign.side),
    top: Math.round(trailHeightAt(sign.t)),
  }
}
