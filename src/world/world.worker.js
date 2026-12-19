import { generateWorld } from './generate.js'

self.onmessage = () => {
  const t0 = performance.now()
  let last = 0
  const res = generateWorld((stage, p) => {
    const now = performance.now()
    if (now - last > 40 || p > 0.95) {
      last = now
      self.postMessage({ type: 'progress', stage, p })
    }
  })
  const transfer = [res.ground.buffer, res.colMax.buffer, res.grass.buffer, res.flowers.buffer]
  for (const c of res.chunks) {
    for (const part of [c.solid, c.glow]) {
      if (part) transfer.push(part.position.buffer, part.normal.buffer, part.color.buffer, part.index.buffer)
    }
  }
  self.postMessage({ type: 'done', world: res, ms: Math.round(performance.now() - t0) }, transfer)
}
