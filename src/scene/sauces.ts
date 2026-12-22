import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three'
import { seeded } from '../kit/support'

/** Mayonnaise and sauce algérienne, in squeeze bottles. Smooth enough to be made here instead of loaded. Own work. */
export const SAUCES: Record<string, { label: string; color: string; glow: string; shine: number; cap: string; body: string }> = {
  mayo: { label: 'MAYONNAISE', color: '#f7e6b0', glow: '#ffe9b0', shine: 0.34, cap: '#a52a17', body: '#f3e3b2' },
  algerienne: { label: 'ALGÉRIENNE', color: '#e6b078', glow: '#ffc890', shine: 0.38, cap: '#4f5a1e', body: '#d68c44' },
}

/** Sauce algérienne has bits in it: paprika, herbs, onion. */
function specks() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 256, 256)
  const r = (i: number, k: number) => seeded(i + 900, k)
  for (let i = 0; i < 260; i++) {
    g.fillStyle = ['#a8401c', '#7d2a12', '#6f7a34', '#ffe2b4'][Math.floor(r(i, 0) * 4)]
    g.globalAlpha = 0.35 + 0.5 * r(i, 1)
    g.beginPath()
    g.ellipse(r(i, 2) * 256, r(i, 3) * 256, 1 + 2.2 * r(i, 4), 0.9 + 1.2 * r(i, 5), r(i, 6) * 3.14, 0, 6.3)
    g.fill()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 4
  return t
}

export function sauceMat(id: string) {
  const { color, glow, shine } = SAUCES[id]
  return new MeshStandardMaterial({ color, roughness: shine, map: id === 'algerienne' ? specks() : null, emissive: new Color(glow), emissiveIntensity: 0.07, vertexColors: true })
}

/** The bottle lies on the table with its tip away from us. Long axis z, the tip at z = -LONG / 2, resting on y = 0. */
export const LONG = 2.6
export const FAT = 0.47
export function bottle() {
  // Hard edges start a new stretch: (distance from the axis, height from the bottom).
  const shape: [number, number][][] = [
    [[0, 0.03], [0.36, 0.02], [0.44, 0.05], [FAT, 0.13], [FAT, 0.5], [FAT - 0.012, 0.9], [FAT, 1.3], [FAT - 0.01, 1.42], [0.43, 1.54], [0.35, 1.65], [0.3, 1.7]],
    [[0.3, 1.7], [0.335, 1.71], [0.345, 1.74], [0.345, 1.88], [0.33, 1.91], [0.2, 1.94]],
    [[0.2, 1.94], [0.165, 1.99], [0.1, 2.3], [0.062, 2.56], [0.05, LONG], [0.018, LONG]],
  ]
  const seg = 30
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (const part of shape)
    part.forEach(([r, h], i) => {
      for (let j = 0; j <= seg; j++) {
        // The middle of the picture is on the side that looks up.
        const a = (j / seg - 0.5) * Math.PI * 2
        const k = pos.length / 3
        pos.push(r * Math.sin(a), FAT + r * Math.cos(a), LONG / 2 - h)
        uv.push(j / seg, h / LONG)
        if (i && j < seg) idx.push(k - seg - 1, k + 1, k, k - seg - 1, k - seg, k + 1)
      }
    })
  return finish(pos, uv, new Array(pos.length).fill(1), idx)
}

/** The skin of the bottle, unrolled: the sauce seen through the plastic, the shop's label, a coloured cap. */
export function bottleMat(id: string) {
  const { label, cap, body } = SAUCES[id]
  const W = 1024
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const up = (h: number) => H * (1 - h / LONG)
  const box = (from: number, to: number, fill: string | CanvasGradient) => ((g.fillStyle = fill), g.fillRect(0, up(to), W, up(from) - up(to)))
  box(0, 1.7, body)
  // Empty near the neck: the plastic is paler there.
  const neck = g.createLinearGradient(0, up(1.72), 0, up(1.44))
  neck.addColorStop(0, 'rgba(255,250,238,.85)')
  neck.addColorStop(1, 'rgba(255,250,238,0)')
  box(1.4, 1.72, neck)
  box(1.7, 1.94, cap)
  g.fillStyle = 'rgba(0,0,0,.16)'
  for (let x = 0; x < W; x += 20) g.fillRect(x, up(1.89), 7, up(1.73) - up(1.89))
  box(1.94, LONG, cap)
  // The label goes three quarters of the way round.
  const [top, low] = [up(1.28), up(0.2)]
  g.fillStyle = '#fbf4e6'
  g.fillRect(W * 0.13, top, W * 0.74, low - top)
  g.fillStyle = cap
  g.fillRect(W * 0.13, top, W * 0.74, 14)
  g.fillRect(W * 0.13, low - 96, W * 0.74, 96)
  // Round shapes are drawn for a surface that is wider than the picture.
  g.save()
  g.translate(W / 2, (top + low) / 2 - 42)
  g.scale((W / (Math.PI * 2 * FAT)) * (LONG / H), 1)
  g.strokeStyle = g.fillStyle = '#a52a17'
  g.lineCap = 'round'
  g.lineWidth = 13
  g.beginPath()
  for (let a = 0; a < Math.PI * 2 * 2.7; a += 0.06) g.lineTo(Math.cos(a) * (5 + a * 5.2), -44 + Math.sin(a) * (5 + a * 5.2))
  g.stroke()
  const font = getComputedStyle(document.documentElement).getPropertyValue('--big') || 'Impact, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `400 104px ${font}`
  g.fillText('DAWRA', 0, 108)
  g.fillStyle = '#fff6e6'
  g.font = `700 44px system-ui, sans-serif`
  g.fillText(label, 0, (low - top) / 2 - 4)
  g.restore()
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return new MeshStandardMaterial({ map, roughness: 0.34, emissive: new Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.06 })
}

function finish(pos: number[], uv: number[], col: number[], idx: number[]) {
  const g = new BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

const SIDES = 6
/** A squeezed line of sauce along a path: round on top, flat below. Gives points as (across, along, up) and how far down the line each is. */
export function squeeze(path: (t: number) => [number, number], steps: number, width: (t: number) => number, tall = 0.62) {
  const n = (steps + 1) * (SIDES + 1)
  const across = new Float32Array(n)
  const along = new Float32Array(n)
  const up = new Float32Array(n)
  const far = new Float32Array(n)
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const [x, y] = path(t)
    const [x0, y0] = path(t - 0.4 / steps)
    const [x1, y1] = path(t + 0.4 / steps)
    const l = Math.hypot(x1 - x0, y1 - y0) || 1
    // Thin at both ends, where the squeezing starts and stops.
    const w = width(t) * Math.sqrt(Math.min(1, t * steps * 0.25, (1 - t) * steps * 0.25) + 0.002)
    for (let j = 0; j <= SIDES; j++) {
      const k = i * (SIDES + 1) + j
      const a = (j / SIDES) * Math.PI
      across[k] = x - ((y1 - y0) / l) * Math.cos(a) * w
      along[k] = y + ((x1 - x0) / l) * Math.cos(a) * w
      up[k] = Math.sin(a) * w * tall
      far[k] = t
      uv.push(across[k] * 0.9, along[k] * 0.9)
      const s = 0.88 + 0.12 * Math.sin(a)
      col.push(s, s * 0.98, s * 0.94)
      if (i < steps && j < SIDES) idx.push(k, k + SIDES + 2, k + SIDES + 1, k, k + 1, k + SIDES + 2)
    }
  }
  return { across, along, up, far, uv, col, idx }
}

/** Side to side over the whole bread, with round turns. `flip` goes front to back instead, so two sauces cross. */
export function zigzag(seed: number, flip: boolean) {
  const n = flip ? 8 : 6
  const A = flip ? 0.78 : 0.95
  const B = flip ? 0.96 : 0.79
  const gap = (2 * B) / (n - 1)
  const R = gap / 2
  const run = 2 * (A - R)
  const turn = Math.PI * R
  const all = n * run + (n - 1) * turn
  return squeeze(
    (t) => {
      let d = Math.min(1, Math.max(0, t)) * all
      const k = Math.min(n - 1, Math.floor(d / (run + turn)))
      d -= k * (run + turn)
      const dir = k % 2 ? -1 : 1
      let x = dir * (d - run / 2)
      let y = -B + k * gap
      if (d > run) {
        const a = (d - run) / R
        x = dir * (run / 2 + R * Math.sin(a))
        y += R * (1 - Math.cos(a))
      }
      // A hand is never quite straight.
      y += 0.03 * Math.sin(x * 2.3 + seed + k * 1.7) + 0.012 * Math.sin(x * 7 + seed * 3)
      x *= 1 + 0.035 * Math.sin(k * 2.3 + seed)
      return flip ? [y, x] : [x, y]
    },
    n * 34,
    (t) => 0.043 + 0.006 * Math.sin(t * 83 + seed) + 0.004 * Math.sin(t * 211),
    0.95,
  )
}

/** A short curl of sauce for the cut. x is its long side, y its height. */
export function curl() {
  const s = squeeze((t) => [t - 0.5, 0.16 * Math.sin(t * 5.4)], 12, () => 0.11, 0.9)
  const pos: number[] = []
  for (let i = 0; i < s.across.length; i++) pos.push(s.across[i], s.up[i], -s.along[i])
  return finish(pos, s.uv, s.col, s.idx)
}
