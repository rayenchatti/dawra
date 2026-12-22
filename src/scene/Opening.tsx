import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Group, type Mesh } from 'three'
import { DISHES } from '../content/dishes'
import { Cooked, radiusOf } from './Bread'
import { Heap } from './Heap'
import { Wrap } from './Wrap'
import { W } from './rig'
import { beat, beltPose, seg, smooth, tour, wrap } from './tour'
import { useBuild } from './store'

const SIDE = -1
const q = new Quaternion()
const pos = new Vector3()
const mouth = new Vector3()
const down = new Vector3()
const long = new Vector3()
const centre = new Vector3()

/** The ring in the measures of the mlewi: half its length and half its width, and its middle along the mlewi. */
const ALONG = 1.1
const ASIDE = 0.61
const MID = -0.105
/** A soft dark patch, as if the word and the colour were a wall close behind the food. */
const plane = new PlaneGeometry(1, 1)
const soft: Record<string, MeshBasicMaterial> = {}
/** Tinted like the wall it falls on. */
const TINT: Record<string, string> = { houma: '#9c1238', marsa: '#141c02', double: '#12030f' }
function shade(id: string) {
  if (soft[id]) return soft[id]
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62)
  for (const [at, a] of [[0, 1], [0.35, 0.82], [0.6, 0.42], [0.82, 0.1], [1, 0]]) r.addColorStop(at, `rgba(0,0,0,${a})`)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return (soft[id] = new MeshBasicMaterial({ map: new CanvasTexture(c), color: TINT[id] ?? '#1a0502', transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false }))
}
/** The order around the ring, from the top right by the left. By default the order of the text. Here: pink salami and
 *  pale cheese on the dark letters of the Houma, and cheese never beside the fries, they look alike when small. */
const ORDER: Record<string, string[]> = { houma: ['salami', 'fromage', 'omelette', 'frites', 'harissa'], marsa: ['mechouia', 'frites', 'escalope', 'fromage'] }
/** Small corrections against the giant letters, in screen heights: [piece, up on a phone, up on a wide screen]. */
const NUDGE: Record<string, [number, number, number][]> = { houma: [[0, 0.012, 0.03], [1, 0.024, 0]], classique: [[0, -0.014, 0]] }

/** Pale or thin things need to be a little bigger to be recognised. */
const BIGGER: Record<string, number> = { fromage: 1.15, escalope: 1.28, omelette: 1.04, thon: 1.08 }
/** Points at equal distances along an oval with full corners, so it clears the corners of the mlewi too.
 *  0 is above the open end, then around by the left. */
const ring = (() => {
  const at = Array.from({ length: 121 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2
    const full = (x: number) => Math.sign(x) * Math.abs(x) ** 0.68
    return [ALONG * full(Math.cos(a)), ASIDE * full(Math.sin(a))]
  })
  const far = [0]
  for (let i = 1; i < 121; i++) far.push(far[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]))
  return { at, far }
})()
function onRing(t: number) {
  const { at, far } = ring
  const d = (((t % 1) + 1) % 1) * far[120]
  let i = 1
  while (far[i] < d) i++
  const k = (d - far[i - 1]) / (far[i] - far[i - 1])
  return [at[i - 1][0] + (at[i][0] - at[i - 1][0]) * k, at[i - 1][1] + (at[i][1] - at[i - 1][1]) * k]
}

function One({ i }: { i: number }) {
  const dish = DISHES[i]
  const tall = useThree((s) => s.size.width / s.size.height) < 1.1
  const kinds = useMemo(() => ORDER[dish.id] ?? [...new Set(dish.parts)], [dish])
  const all = useRef<Group>(null)
  const roll = useRef<Group>(null)
  const paper = useRef<Group>(null)
  const loose = useRef<(Group | null)[]>([])
  const under = useRef<(Mesh | null)[]>([])
  const behind = useRef<Mesh>(null)
  // Waiting at the edge or in the line-up: the light bread. It turns full as soon as it starts for the centre.
  const [lite, setLite] = useState(i !== 0)

  useFrame(() => {
    const a = all.current!
    const d = wrap(i - tour.slide)
    const front = Math.abs(d) < 0.5
    const { p, enter, fly, seen, intro } = tour
    const edge = Math.abs(d) > 0.95
    if (edge !== lite) setLite(edge)
    // The one in front hands over to the real bread as soon as the scroll starts.
    roll.current!.visible = !(front && p > 0)
    a.visible = useBuild.getState().mode === 'tour' && (intro > 0 || Math.abs(d) < 1.4) && p < 0.12
    if (!a.visible) return
    const size = beltPose(d, i, pos, q)
    // Rolling in (first visit without line-up, or after an order): from beyond the right edge.
    if (front && enter) pos.x += enter * seen.w * 1.06
    roll.current!.quaternion.copy(q)
    roll.current!.position.copy(pos)
    // Into the basket, top right.
    const f = front ? fly : 0
    roll.current!.position.x += seen.w * 0.34 * f
    roll.current!.position.y += seen.h * (0.5 * f + 0.1 * Math.sin(Math.PI * f))
    roll.current!.scale.setScalar(size * (1 - 0.85 * f))
    if (!front) roll.current!.position.x += Math.sign(d) * p * 20
    // The paper slides off down the roll as soon as the scroll starts, while the bread lies down.
    const off = front ? smooth(seg(p, 0, 0.045)) : 0
    const w = paper.current!
    w.visible = off < 1 && (!front || p < 0.045)
    w.quaternion.copy(roll.current!.quaternion)
    w.scale.copy(roll.current!.scale)
    w.position.copy(roll.current!.position).add(down.set(-2.6 * off, -0.6 * off * off, 0).applyQuaternion(w.quaternion))

    mouth.set(0.62, 0, 0).applyQuaternion(q).add(pos)
    const dive = beat.dive(p)
    // A ring around the mlewi, evenly spaced in the order of the text (Rayen, 2026-12-18). It leans with the
    // mlewi and stays just outside it, so no piece covers the mlewi or reaches a neighbour (Rayen, 2026-12-20).
    // It turns with the finger and the scroll, never by itself.
    const n = kinds.length
    const here = 1 - smooth(Math.min(1, Math.abs(d)))
    long.set(1, 0, 0).applyQuaternion(q)
    centre.copy(long).multiplyScalar(MID * size).add(pos)
    long.z = 0
    long.normalize()
    // The shadow of the mlewi itself.
    const b = behind.current!
    b.visible = off < 1 && f < 0.5 && (!front || p < 0.045)
    b.position.set(centre.x + 0.06 * size, centre.y - 0.09 * size, centre.z - 0.7)
    b.rotation.z = Math.atan2(long.y, long.x)
    b.scale.set(2.05 * size, 1.12 * size, 1).multiplyScalar(Math.max(0.001, 1 - off) * (1 - 0.22 * Math.min(1, Math.abs(d))))
    kinds.forEach((id, k) => {
      const el = loose.current[k]!
      // At rest the first ingredient is at the top of every ring.
      // It starts a little to the right, beside the letters and not on their middle.
      let t = k / n - (tall ? 0.045 : 0.06) - d * 0.45 + beat.cloth(p) * 0.48
      t -= Math.floor(t)
      // On a phone the lower left corner of the ring is at the edge of the screen: pass it higher, and never leave the screen.
      if (tall) t -= 0.05 * Math.exp(-(((t - 0.355) / 0.06) ** 2))
      const [far, aside] = onRing(t)
      const u = far < 0 ? far * 0.93 : far
      // The bag is wider at the lower right: stay as far from it as everywhere else.
      const v = far < 0.3 && aside < 0 ? aside * 1.12 : aside
      el.position.set(centre.x + (long.x * u - long.y * v) * size, centre.y + (long.y * u + long.x * v) * size, centre.z + 0.1)
      if (tall) el.position.x = Math.max(-seen.w / 2 + 0.25, Math.min(seen.w / 2 - 0.25, el.position.x))
      for (const [w, up, upWide] of NUDGE[dish.id] ?? []) if (w === k) el.position.y += (tall ? up : upWide) * seen.h * here
      // The lowest piece keeps clear of the dots on a short phone, and of the screen edge on a wide one.
      if (far < -0.8) el.position.y += (tall ? Math.max(0, seen.w / seen.h - 0.5) * 0.17 : 0.012) * seen.h
      el.position.lerp(mouth, dive)
      el.rotation.set(id === 'omelette' ? 1.27 : id in BIGGER ? 1.1 : 0.95, id === 'escalope' ? -0.15 : id === 'omelette' ? -0.45 : 0, id === 'omelette' ? 0 : 0.16 * (k % 3) - 0.16)
      el.scale.setScalar((tall ? 0.5 : 0.62) * (tall && id === 'escalope' ? 1.08 : (BIGGER[id] ?? 1)) * here * (1 - dive) * (1 - smooth(intro)) + 0.001)
      el.visible = dive < 1 && intro < 1 && here > 0.01
      const s = under.current[k]!
      s.visible = el.visible && dive < 0.5
      s.position.set(el.position.x + 0.035, el.position.y - 0.055, el.position.z - 0.4)
      s.scale.setScalar(el.scale.x * 0.8)
    })
  })

  return (
    <group ref={all} name={`dish-${i}`}>
      <group ref={roll}>
        <group position-x={(-SIDE * W) / 4}>
          <Cooked side={SIDE} R={radiusOf(dish.parts.length)} ids={dish.parts} lite={lite} />
        </group>
      </group>
      <group ref={paper}>
        <Wrap R={radiusOf(dish.parts.length)} />
      </group>
      <mesh ref={behind} geometry={plane} material={shade(dish.id)} renderOrder={-2} />
      {kinds.map((id, k) => (
        <mesh key={'under-' + id} ref={(el) => void (under.current[k] = el)} geometry={plane} material={shade(dish.id)} renderOrder={-1} />
      ))}
      {kinds.map((id, k) => (
        <group key={id} name="loose" ref={(el) => void (loose.current[k] = el)}>
          <Heap id={id} shadow={false} />
        </group>
      ))}
    </group>
  )
}

/** The four house mlewis on the belt: the one in front and its neighbours at the edges. */
export const Opening = () => DISHES.map((d, i) => <One key={d.id} i={i} />)
