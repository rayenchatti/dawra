import { useLayoutEffect, useMemo, useRef } from 'react'
import { invalidate } from '@react-three/fiber'
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Object3D, type InstancedMesh } from 'three'
import { seeded } from '../kit/support'
import { sauceOf } from './items'
import { food, useFood } from './models'

/** How one piece of each ingredient sits in the cut: its size there, how many places it wants, and how it is
 *  turned. flat: lies across the cut. end: shows its end, like a fry cut through. */
const IN_CUT: Record<string, { size: number; want: number; pose: 'flat' | 'end' | 'any'; out: number; per?: number }> = {
  mayo: { size: 0.42, want: 0.8, pose: 'flat', out: 0.05 },
  algerienne: { size: 0.42, want: 0.8, pose: 'flat', out: 0.05 },
  thon: { size: 0.62, want: 2, pose: 'any', out: 0.0 },
  escalope: { size: 0.42, want: 1.5, pose: 'flat', out: 0.0 },
  omelette: { size: 0.24, want: 1, pose: 'flat', out: -0.06 },
  fromage: { size: 0.4, want: 1.2, pose: 'flat', out: 0.03 },
  salami: { size: 0.36, want: 1.7, pose: 'flat', out: 0.05, per: 3 },
  frites: { size: 0.3, want: 1.4, pose: 'end', out: 0.0 },
  oignons: { size: 0.32, want: 1, pose: 'flat', out: 0.05 },
  chawarma: { size: 0.42, want: 2.2, pose: 'any', out: 0.02 },
}
const PLACES = 30
const o = new Object3D()

/** The moist ground behind the pieces: bumps and hollows, painted with the sauce that was chosen. */
function ground(seed: number) {
  const g = new BufferGeometry()
  const n = 14
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= 40; j++) {
      const r = i / n
      const a = (j / 40) * Math.PI * 2
      const x = r * Math.cos(a)
      const y = r * Math.sin(a)
      const bump = 0.05 * Math.sin(x * 9 + seed) * Math.cos(y * 11 - seed) + 0.03 * Math.sin(x * 21 + y * 17)
      pos.push(x * 1.02, y * 0.8, -0.1 + bump * (1 - r ** 6))
      uv.push(0.5 + x * 0.3, 0.5 + y * 0.3)
      if (i < n && j < 40) {
        const k = i * 41 + j
        idx.push(k, k + 41, k + 42, k, k + 42, k + 1)
      }
    }
  g.setIndex(idx)
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(new Array(pos.length).fill(1), 3))
  g.computeVertexNormals()
  return g
}
export const GROUND = [ground(1), ground(4)]

let sticks: BufferGeometry | undefined
/** Salami in a mlewi is chopped into small sticks. Cut out of the picture of the slice, with clear corners. */
function strip() {
  if (sticks) return sticks
  const g = new BoxGeometry(1, 0.15, 0.2, 5, 1, 1)
  const p = g.attributes.position
  const uv = g.attributes.uv
  // The picture of the slice is laid out in pieces: find where the middle of its top face is, and which way it lies.
  const slice = food('salami')!.piece!
  const at = slice.attributes.position
  const up = slice.attributes.normal
  const pic = slice.attributes.uv
  const nearest = (x: number, z: number) => {
    let best = 0
    let far = Infinity
    for (let i = 0; i < at.count; i++) {
      const d = (at.getX(i) - x) ** 2 + (at.getZ(i) - z) ** 2
      if (up.getY(i) > 0.5 && d < far) [best, far] = [i, d]
    }
    return best
  }
  const [a, b, c] = [nearest(-0.8, -0.5), nearest(0.8, -0.5), nearest(0, 0.95)]
  const [bx, bz, cx, cz] = [at.getX(b) - at.getX(a), at.getZ(b) - at.getZ(a), at.getX(c) - at.getX(a), at.getZ(c) - at.getZ(a)]
  const det = bx * cz - bz * cx
  const paint = (i: number, x: number, z: number) => {
    const u = x - at.getX(a)
    const v = z - at.getZ(a)
    const k = (u * cz - v * cx) / det
    const l = (v * bx - u * bz) / det
    uv.setXY(i, pic.getX(a) + k * (pic.getX(b) - pic.getX(a)) + l * (pic.getX(c) - pic.getX(a)), pic.getY(a) + k * (pic.getY(b) - pic.getY(a)) + l * (pic.getY(c) - pic.getY(a)))
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    p.setZ(i, p.getZ(i) + 0.16 * (x * x - 0.12))
    paint(i, x * 0.7, (p.getZ(i) + p.getY(i)) * 0.7)
  }
  g.setAttribute('color', new Float32BufferAttribute(new Array(p.count * 3).fill(1), 3))
  g.computeVertexNormals()
  return (sticks = g)
}

function Pieces({ id, places, side, grow = 1 }: { id: string; places: number[]; side: number; grow?: number }) {
  const ref = useRef<InstancedMesh>(null)
  const f = food(id)!
  const geo = id === 'salami' ? strip() : (f.piece ?? f.heap)
  const { per = 1 } = IN_CUT[id]
  useLayoutEffect(() => {
    const { size, pose, out } = IN_CUT[id]
    places.flatMap((k) => Array.from({ length: per }, (_, j) => k + (j * PLACES) / 3.3)).forEach((k, i) => {
      const r = (n: number) => seeded(Math.round(k * 30) + side + 5, n + id.length)
      const a = k * 2.39996 + side * 1.3
      const q = 0.78 * Math.sqrt(((k % PLACES) + 0.5) / PLACES)
      o.position.set(q * Math.cos(a), q * 0.77 * Math.sin(a), out - 0.03 + 0.07 * r(1))
      // The piece file lies flat: x is its long side, y its thin one. Here the cut faces us along z.
      if (pose === 'flat') o.rotation.set(Math.PI / 2 + (r(2) - 0.5) * 0.7, (r(3) - 0.5) * 0.5, r(4) * 6.28, 'ZXY')
      else if (pose === 'end') o.rotation.set((r(2) - 0.5) * 0.9, Math.PI / 2 + (r(3) - 0.5) * 1.5, r(4) * 6.28, 'ZXY')
      else o.rotation.set(r(2) * 6.28, r(3) * 6.28, r(4) * 6.28)
      o.scale.setScalar(grow * size * (0.85 + 0.35 * r(5)))
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
    })
    ref.current!.instanceMatrix.needsUpdate = true
    invalidate()
  }, [id, places, side, geo, grow])
  return <instancedMesh ref={ref} args={[geo, f.many, places.length * per]} receiveShadow frustumCulled={false} />
}

/** What you see in the cut. Always the ingredients that were really chosen, in the right amounts.
 *  Built in the measures of the mlewi model: radius about 1, facing +z. */
/** few: half the pieces, a little bigger, for the small ones of a big order. */
export function Filling({ ids, side, few }: { ids: string[]; side: number; few?: boolean }) {
  const v = useFood()
  const shares = useMemo(() => {
    const solid = ids.filter((id) => IN_CUT[id])
    const places: Record<string, number[]> = {}
    const weight = solid.map((id) => IN_CUT[id].want)
    const all = weight.reduce((a, b) => a + b, 0)
    // Deals the places out like cards, so every ingredient is spread over the whole cut.
    const debt = weight.map(() => 0)
    if (solid.length)
      for (let k = 0; k < PLACES; k++) {
        debt.forEach((_, i) => (debt[i] += weight[i] / all))
        const i = debt.indexOf(Math.max(...debt))
        debt[i] -= 1
        if (!few || k % 2 === 0) (places[solid[i]] ??= []).push((k * 7) % PLACES)
      }
    return places
  }, [ids, few])
  const f = food(sauceOf(ids))
  return (
    <group>
      {f && <mesh geometry={GROUND[side > 0 ? 0 : 1]} material={f.sauce ?? f.mat} receiveShadow />}
      {Object.entries(shares).map(([id, places]) => v && food(id) && <Pieces key={id + places.length} id={id} places={places} side={side} grow={few ? 1.22 : 1} />)}
    </group>
  )
}
