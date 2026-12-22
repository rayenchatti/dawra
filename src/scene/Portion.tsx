import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { invalidate, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Object3D, Quaternion, Sphere, Vector3, type InstancedMesh, type Mesh, type MeshStandardMaterial } from 'three'
import { sound } from '../kit/sound'
import { reducedMotion, seeded } from '../kit/support'
import { itemById, type Item } from './items'
import { food, useFood, type Food } from './models'
import { AWAY, WIDE } from './Heap'
import { FAT, LONG, zigzag } from './sauces'
import { D, THICK, curve, rig } from './rig'
import { useBuild, type Part } from './store'
import { beat, tour } from './tour'

const at = { z: 0, y: 0, a: 0, r: 0 }
const o = new Object3D()
const FLY = 0.46
const big = new Sphere(new Vector3(0, 0, -1), 6)
const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** In the unmaking: which ingredient it is (k of n), and where it hangs in the air. */
export type Lift = { k: number; n: number; at: [number, number, number]; size: number }
type P = { part: Part; from: [number, number, number]; layer: number; lift?: Lift }
type Q = P & { item: Item; model: Food }
const TILT = 0.85
const sinT = Math.sin(TILT)
const cosT = Math.cos(TILT)

/** Plays a portion from its bowl (0) to lying on the bread (length), and back when it is removed. */
function useFlight(part: Part, length: number, land: () => void) {
  const clock = useRef({ t: 0, v: 0 })
  useLayoutEffect(() => {
    const c = clock.current
    const go = () => {
      c.v++
      invalidate()
    }
    if (part.still && !part.leaving) {
      c.t = length
      return go()
    }
    if (reducedMotion()) {
      c.t = part.leaving ? 0 : length
      go()
      if (part.leaving) useBuild.getState().drop(part.uid)
      return
    }
    const tl = part.leaving
      ? gsap.to(c, { t: 0, duration: 0.3, ease: 'power1.in', onUpdate: go, onComplete: () => useBuild.getState().drop(part.uid) })
      : gsap
          .timeline({ delay: part.wait ?? 0, onUpdate: go })
          .to(c, { t: length, duration: length, ease: 'none' })
          .call(land, undefined, FLY * 0.96)
    return () => void tl.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- starts once, and once more when leaving
  }, [part.leaving])
  return clock
}

/** True when nothing this portion depends on has changed since the last frame. */
function useSame(clock: RefObject<{ t: number; v: number }>, layer: number, lift?: Lift) {
  const seen = useRef('')
  return () => {
    const key = `${rig.v}/${clock.current.v}/${layer}/${lift?.at.join() ?? ''}`
    if (seen.current === key) return true
    seen.current = key
    return false
  }
}
const lifted = (lift?: Lift) => (lift ? ([beat.rise(tour.p, lift.k, lift.n), beat.home(tour.p, lift.k, lift.n)] as const) : ([0, 0] as const))

/** Only pieces that lie on the bread can be tapped off: one still in the air must not block the bowl behind it. */
const tapOff = (uid: number, lying: () => boolean) => (e: ThreeEvent<MouseEvent>) => {
  if (e.delta > 8 || !lying() || useBuild.getState().mode !== 'build') return
  e.stopPropagation()
  sound.undo()
  useBuild.getState().remove(uid)
}

/** Fries, tuna, strips: many small pieces, each with its own fall. */
function Bits({ part, from, layer, item, lift, model }: Q) {
  const { n, len, stagger, bounce, slide, spin, turn } = item.bit!
  const geo = model.piece!
  const { scale, flat } = useMemo(() => {
    geo.computeBoundingBox()
    const s = geo.boundingBox!.getSize(new Vector3())
    const scale = len / Math.max(s.x, s.z)
    return { scale, flat: (s.y * scale) / 2 }
  }, [geo, len])
  const ref = useRef<InstancedMesh>(null)
  const length = FLY + stagger * n + 0.3
  const clock = useFlight(part, length, () => sound.arrive(item.noise, n))
  const same = useSame(clock, layer, lift)
  const spots = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const r = (k: number) => seeded(part.uid, i * 7 + k)
        return {
          x: ((i + 0.15 + 0.7 * r(0)) / n - 0.5) * 1.95,
          s: 0.42 + 0.95 * r(1),
          turn: turn ? (r(2) - 0.5) * 2 * turn : r(2) * 6.28,
          lean: (r(6) - 0.5) * 0.3,
          size: 0.85 + 0.3 * r(3),
          way: r(4) * 6.28,
          h: THICK + flat * 0.9 + layer * 0.022 + r(5) * 0.02,
        }
      }),
    [n, part.uid, turn, flat, layer],
  )
  useFrame(() => {
    if (same()) return
    const m = ref.current!
    const [up, home] = lifted(lift)
    m.visible = rig.S < D - 0.001 && home < 0.995 // rolled up: the cut shows the filling instead
    m.boundingSphere = big
    const t = clock.current.t
    spots.forEach((p, i) => {
      const own = t - i * stagger
      const f = clamp(own / FLY)
      const hop = clamp((own - FLY) / 0.26)
      const rest = (1 - hop) ** 2 * slide
      const s = p.s + Math.sin(p.way) * rest
      curve(s, Math.min(p.h, 0.15), at)
      const inRoll = at.a ? 0.6 : 1
      const arc = Math.sin(Math.PI * f) * (0.95 + 0.2 * Math.sin(p.way)) + Math.sin(Math.PI * hop) * bounce
      const x = p.x + Math.cos(p.way) * rest
      const sx = from[0] + Math.cos(p.way) * 0.1
      const sz = from[2] + Math.sin(p.way) * 0.1
      o.position.set(sx + (x - sx) * f, from[1] + (at.y - from[1]) * f + arc, sz + (at.z - sz) * f)
      o.rotation.set(p.lean - at.a + (1 - f) * spin * Math.sin(p.way), p.turn + (1 - f) * spin + (1 - hop) * slide * 6, p.lean * 0.7 + (1 - f) * spin * Math.cos(p.way), 'XYZ')
      o.scale.setScalar(p.size * scale * inRoll * (own <= 0 ? 0.001 : 0.7 + 0.3 * f))
      if (lift && up) {
        // Gathers into a small heap in the air, half a turn on the way, then sinks into its bowl.
        const a = i * 2.39996 + part.uid + Math.PI * up
        const r = 0.25 * lift.size * Math.sqrt((i + 0.5) / n) * (1 - 0.5 * home)
        const k = 1 - home
        o.position.x += (lift.at[0] + r * Math.cos(a) - o.position.x) * up
        o.position.y += (lift.at[1] + r * Math.sin(a) * sinT + (i % 3) * 0.03 - o.position.y) * up
        o.position.z += (lift.at[2] - r * Math.sin(a) * cosT - o.position.z) * up
        o.position.x += (from[0] + r * Math.cos(a) - o.position.x) * home
        o.position.y += (0.08 + (i % 3) * 0.03 - o.position.y) * home + Math.sin(Math.PI * home) * 0.5
        o.position.z += (from[2] + r * Math.sin(a) - o.position.z) * home
        o.rotation.x += TILT * up * k
        o.rotation.y += Math.PI * up
        o.scale.multiplyScalar(1 + (lift.size * 1.25 - 1) * up * k)
      }
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} name={`part-${part.uid}`} args={[geo, model.many, n]} castShadow receiveShadow frustumCulled={false} onClick={tapOff(part.uid, () => clock.current.t >= length - 0.01)} />
}

/** Soft things are a list of points on the bread (across, along, up) that bend with it. */
type Cloth = { across: Float32Array; along: Float32Array; up: Float32Array; normal?: Float32Array; /** For a squeezed line: how far down the line each point is. */ far?: Float32Array; width: number; geo: BufferGeometry }

/** The folded omelette: the real model, laid on its side and pressed a little. */
function omeletteCloth(model: Food): Cloth {
  const geo = model.heap.clone()
  const p = geo.attributes.position
  const nor = geo.attributes.normal
  const n = p.count
  const c: Cloth = { across: new Float32Array(n), along: new Float32Array(n), up: new Float32Array(n), normal: new Float32Array(n * 3), width: 0.5, geo }
  const k = 1 / model.size.z
  const v = new Vector3()
  for (let i = 0; i < n; i++) {
    // The model is long along z and folded along x: the long side goes across the bread.
    c.across[i] = p.getZ(i) * k
    c.along[i] = p.getX(i) * k
    c.up[i] = (p.getY(i) - model.box.min.y) * k * 0.62
    v.set(nor.getZ(i), nor.getY(i), -nor.getX(i)).toArray(c.normal!, i * 3)
  }
  geo.setAttribute('position', new Float32BufferAttribute(n * 3, 3).setUsage(DynamicDrawUsage))
  geo.setAttribute('normal', new Float32BufferAttribute(n * 3, 3).setUsage(DynamicDrawUsage))
  return c
}

/** Harissa and mechouia: spread over the whole bread like sauce on a pizza, a border of bread left around.
 *  Mechouia is chunkier and stops a little earlier, so harissa under it still shows at the edge. */
function spreadCloth(wave: number, chunky: boolean): Cloth {
  const geo = new BufferGeometry()
  const nu = 44
  const nv = 40
  const n = (nu + 1) * (nv + 1)
  const index: number[] = []
  const uv = new Float32Array(n * 2)
  const A = chunky ? 0.96 : 1.1
  const B = chunky ? 0.84 : 0.97
  // width: how big it is held up in the air, smaller than spread out.
  const c: Cloth = { across: new Float32Array(n), along: new Float32Array(n), up: new Float32Array(n), width: A * 1.8, geo }
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const k = i * (nv + 1) + j
      const u = (i / nu) * 2 - 1
      const v = (j / nv) * 2 - 1
      const edge = Math.max(Math.abs(u), Math.abs(v))
      // Round corners, and an edge pushed by the spoon: never straight.
      const corner = 1 - 0.16 * (Math.abs(u) * Math.abs(v)) ** 3
      const ang = Math.atan2(v * B, u * A)
      const wob = 1 + edge ** 6 * ((chunky ? 0.06 : 0.035) * Math.sin(5 * ang + wave) + 0.025 * Math.sin(11 * ang + wave * 2) + 0.012 * Math.sin(23 * ang))
      const x = u * A * corner * wob
      const y = v * B * corner * wob
      c.across[k] = x
      c.along[k] = y
      // One round picture of the sauce stretched over all of it, pushed about a little like a spoon would.
      const tx = u * corner + 0.05 * Math.sin(v * 3.1 + wave) + 0.03 * Math.sin(v * 7.3 - u * 2)
      const ty = v * corner + 0.05 * Math.sin(u * 2.7 - wave) + 0.03 * Math.sin(u * 6.1 + v * 3)
      uv.set([0.5 + 0.3 * tx, 0.5 + 0.3 * ty], k * 2)
      const bump = chunky
        ? 0.012 + 0.009 * Math.sin(x * 17 + wave) * Math.sin(y * 15) + 0.006 * Math.sin(x * 37 - y * 29)
        : 0.005 + 0.003 * Math.sin(x * 13 + y * 9 + wave) + 0.002 * Math.sin(x * 31 - y * 23)
      c.up[k] = bump * (1 - edge ** 8 * 0.7)
      if (i < nu && j < nv) index.push(k, k + 1, k + nv + 2, k, k + nv + 2, k + nv + 1)
    }
  geo.setIndex(index)
  geo.setAttribute('position', new Float32BufferAttribute(n * 3, 3).setUsage(DynamicDrawUsage))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return c
}

/** Mayonnaise and algérienne: squeezed from side to side over the whole bread, so what lies below still shows. */
function drizzleCloth(wave: number, flip: boolean): Cloth {
  const { across, along, up, far, uv, col, idx } = zigzag(wave, flip)
  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(across.length * 3, 3).setUsage(DynamicDrawUsage))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new Float32BufferAttribute(col, 3))
  return { across, along, up, far, width: 1.9, geo }
}
/** How much of the line is in the air while it is poured, and the times: lift the bottle, squeeze, put it back. */
const FALL = 0.018
const TAKE = 0.34
const SQUEEZE = 1.25
const BACK = 0.36
const OVER = 0.3
/** Bottles that are in the hand and not on the table. */
export const pouring = new Map<string, number>()
const tip = new Vector3()
const head = new Vector3()
const rest = new Quaternion()
const held = new Quaternion()
const toBase = new Vector3()
const outward = new Vector3(0, 0, 1)
const ease = (v: number) => v * v * (3 - 2 * v)

/** Harissa spread thin is brighter than the deep pot of it, and wet. */
const thins = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>()
function thin(m: MeshStandardMaterial) {
  let t = thins.get(m)
  if (!t) {
    t = m.clone()
    t.color.multiplyScalar(1.35)
    t.roughness = 0.42
    thins.set(m, t)
  }
  return t
}

/** The sauces and the omelette: one soft piece that bends with the bread. */
function Soft({ part, from, layer, item, lift, model }: Q) {
  const { kind } = item
  const spread = kind !== 'omelette'
  const length = kind === 'drizzle' ? TAKE + SQUEEZE + BACK : FLY + 0.5
  const clock = useFlight(part, length, () => sound.arrive(item.noise, 1))
  const same = useSame(clock, layer, lift)
  const body = useRef<Mesh>(null)
  const hand = useRef<Mesh>(null)
  const tall = useThree((s) => s.size.width / s.size.height < 1.1)
  // Back on the table if it is taken off while the bottle is in the air.
  useEffect(() => () => void (pouring.get(item.id) === part.uid && (pouring.delete(item.id), invalidate())), [item.id, part.uid])
  const shape = useMemo(() => {
    const r = (k: number) => seeded(part.uid, k)
    const cloth = kind === 'drizzle' ? drizzleCloth(r(3) * 6.28, item.id === 'algerienne') : spread ? spreadCloth(r(3) * 6.28, kind === 'paste') : omeletteCloth(model)
    cloth.geo.boundingSphere = big
    if (spread) return { cloth, size: 1, cx: (r(0) - 0.5) * 0.05, cs: D / 2 + (r(1) - 0.5) * 0.05, turn: (r(2) - 0.5) * 0.05 }
    return { cloth, size: 1.25, cx: (r(0) - 0.5) * 0.3, cs: 0.88 + (r(1) - 0.5) * 0.2, turn: (r(2) - 0.5) * 0.4 }
  }, [kind, item.id, part.uid, spread, model])

  useFrame(() => {
    if (same()) return
    const [up, home] = lifted(lift)
    body.current!.visible = rig.S < D - 0.001 && home < 0.995
    const t = clock.current.t
    const f = clamp(t / FLY)
    const late = clamp((t - FLY) / 0.5)
    const flop = (1 - late) ** 2 * Math.cos(late * 9)
    // A spoonful flies in, lands, and is spread out to the border.
    const grow = !spread || shape.cloth.far ? 1 : f < 1 ? 0.16 + 0.1 * f : 0.26 + 0.74 * (1 - (1 - late) ** 3)
    const { cloth, size, cx, cs, turn } = shape
    const { across, along, up: high, normal, far: line, width, geo } = cloth
    const c = Math.cos(turn)
    const sn = Math.sin(turn)
    const p = geo.attributes.position.array as Float32Array
    const nn = normal && (geo.attributes.normal.array as Float32Array)
    const base = THICK + 0.006 + layer * 0.016
    const q = f * f * (3 - 2 * f)
    const airSize = lift ? ((0.44 * lift.size) / width) * (1 - 0.5 * home) : 1
    // How far down the line the bottle is.
    const drawn = clamp((t - TAKE) / SQUEEZE)
    if (line) {
      const rows = across.length / 7 - 1
      const w = Math.min(rows - 1, Math.floor(drawn * rows))
      const mixed = (list: Float32Array) => {
        const mid = (n: number) => (list[n * 7] + list[n * 7 + 6]) / 2
        return mid(w) + (mid(w + 1) - mid(w)) * (drawn * rows - w)
      }
      const x = mixed(across)
      const y = mixed(along)
      curve(cs + x * sn + y * c, base, at)
      head.set(cx + x * c - y * sn, at.y + OVER, at.z)
      tip.copy(head)
      const inHand = t > 0.001 && t < length - 0.001 && !part.leaving && !lift && rig.S < 0.3
      const b = hand.current!
      b.visible = inHand
      if (inHand !== (pouring.get(item.id) === part.uid)) {
        if (inHand) pouring.set(item.id, part.uid)
        else if (pouring.get(item.id) === part.uid) pouring.delete(item.id)
        invalidate()
      }
      if (inHand) {
        const k = (WIDE[item.id] / LONG) * (tall ? 0.86 : 1)
        // 0 on the table, 1 over the bread. The wrist lags behind the tip, so the bottle leans into every pass.
        const up = t < TAKE ? ease(t / TAKE) : 1 - ease(clamp((t - TAKE - SQUEEZE) / BACK))
        toBase.set(0.55 - 0.3 * x, 0.8, -0.3 - 0.25 * y).normalize()
        held.setFromUnitVectors(outward, toBase)
        b.quaternion.slerpQuaternions(rest, held, up)
        const s = k * (1 + 0.28 * up)
        b.scale.setScalar(s)
        // Where the tip is when it lies in its place.
        const zt = from[2] + AWAY[item.id] * (tall ? 0.86 : 1) - (LONG / 2) * k
        head.set(from[0] + (head.x - from[0]) * up, FAT * k + (head.y - FAT * k) * up + Math.sin(Math.PI * up) * 0.35, zt + (head.z - zt) * up)
        b.position.set(0, FAT, -LONG / 2).multiplyScalar(-s).applyQuaternion(b.quaternion).add(head)
      }
    }
    for (let i = 0; i < across.length; i++) {
      const u = across[i]
      const px = (u * c - along[i] * sn) * size * grow
      const ps = (u * sn + along[i] * c) * size * grow
      const h = high[i] * size
      curve(cs + ps, Math.min(base + h, 0.17), at)
      const far = px * px + ps * ps
      const k = i * 3
      if (line) {
        // It leaves the tip of the bottle and drops onto the bread. What is not squeezed out yet waits in the tip.
        const s = clamp((drawn * (1 + FALL) - line[i]) / FALL)
        const air = (1 - s) ** 2
        p[k] = cx + px + (s > 0 ? 0 : tip.x - cx - px)
        p[k + 1] = s > 0 ? at.y + (tip.y - at.y) * air : tip.y
        p[k + 2] = s > 0 ? at.z : tip.z
      } else if (f < 1) {
        const small = spread ? 1 : 0.45 + 0.55 * q
        p[k] = from[0] + (cx - from[0]) * q + px * small
        p[k + 1] = (base + h) * q + (1 - q) * from[1] + Math.sin(Math.PI * f) * 1.05 + far * 0.55 * Math.sin(Math.PI * Math.min(1, f + 0.12))
        p[k + 2] = from[2] + (0.2 - cs - from[2]) * q - ps * small
      } else {
        p[k] = cx + px
        p[k + 1] = at.y + (spread ? 0 : far * 0.1 * Math.abs(flop))
        p[k + 2] = at.z
      }
      let angle = f < 1 ? 0 : -at.a
      if (lift && up) {
        const ax = u * airSize
        const as = along[i] * airSize
        const ah = high[i] * airSize * (normal ? 1 : 1.6)
        p[k] += (lift.at[0] + ax - p[k]) * up
        p[k + 1] += (lift.at[1] + as * sinT + ah * cosT - p[k + 1]) * up
        p[k + 2] += (lift.at[2] - as * cosT + ah * sinT - p[k + 2]) * up
        p[k] += (from[0] + ax - p[k]) * home
        p[k + 1] += (0.12 + ah - p[k + 1]) * home + Math.sin(Math.PI * home) * 0.5
        p[k + 2] += (from[2] - as - p[k + 2]) * home
        angle = TILT * up * (1 - home)
      }
      if (nn) {
        // Turned with the bread. Recalculating would show every seam of the picture.
        const nx = normal![k] * c + normal![k + 2] * sn
        const nz = normal![k + 2] * c - normal![k] * sn
        nn[k] = nx
        nn[k + 1] = normal![k + 1] * Math.cos(angle) - nz * Math.sin(angle)
        nn[k + 2] = normal![k + 1] * Math.sin(angle) + nz * Math.cos(angle)
      }
    }
    geo.attributes.position.needsUpdate = true
    if (nn) geo.attributes.normal.needsUpdate = true
    else geo.computeVertexNormals()
  })
  const mat = useMemo(() => (kind === 'smear' ? thin(model.mat) : (model.sauce ?? model.mat)), [kind, model])
  const line = <mesh ref={body} name={`part-${part.uid}`} geometry={shape.cloth.geo} material={mat} castShadow={!spread} receiveShadow frustumCulled={false} onClick={tapOff(part.uid, () => clock.current.t >= length - 0.01)} />
  if (!model.sauce) return line
  return (
    <>
      {line}
      <mesh ref={hand} visible={false} geometry={model.heap} material={model.mat} castShadow frustumCulled={false} />
    </>
  )
}

export function Portion(p: P) {
  useFood()
  const item = itemById(p.part.itemId)
  const model = food(item.id)
  if (!model) return null
  return item.kind === 'bits' ? <Bits {...p} item={item} model={model} /> : <Soft {...p} item={item} model={model} />
}
