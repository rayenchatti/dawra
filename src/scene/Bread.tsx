import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { invalidate, useFrame } from '@react-three/fiber'
import { BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, ExtrudeGeometry, Sprite, SpriteMaterial, Float32BufferAttribute, Quaternion, Shape, Vector3, type Group, type Mesh, MeshStandardMaterial } from 'three'
import { D, FRONT, SPACE, THICK, W, curve, outerRadius, rig } from './rig'
import { liePose, tour, wrap, HERO_Y, MIDDLE, standPose } from './tour'
import { Filling, GROUND } from './Filling'
import { sauceOf } from './items'
import { food, surface, useFood } from './models'
import { present, useBuild, waitingCount } from './store'

const NX = 10
const NS = 72
const at = { z: 0, y: 0, a: 0, r: 0 }

/** Width of the sheet at distance s: a square with round corners. */
const half = (s: number) => (W / 2) * (1 - 0.1 * Math.abs((2 * s) / D - 1) ** 7)

/** Half of the bread: two faces and the rims. side -1 is left, 1 is right. Cut in the middle from the start. */
function sheet(side: number) {
  const pts: { f: number; s: number; face: 1 | -1 | 0; nx: number }[] = []
  const index: number[] = []
  const grid = (rows: typeof pts[], flip: boolean) => {
    const n = rows[0].length
    const base = pts.length
    rows.forEach((r) => pts.push(...r))
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < n - 1; j++) {
        const a = base + i * n + j
        const q = [a, a + 1, a + n + 1, a + n]
        if (flip) q.reverse()
        index.push(q[0], q[1], q[2], q[0], q[2], q[3])
      }
  }
  const S = Array.from({ length: NS + 1 }, (_, i) => (i / NS) * D)
  for (const face of [1, -1] as const)
    grid(S.map((s) => Array.from({ length: NX + 1 }, (_, j) => ({ f: j / NX, s, face, nx: 0 }))), (face < 0) !== side < 0)
  for (const f of [0, 1]) {
    const nx = f ? side : -side
    grid(S.map((s) => [1, -1].map((face) => ({ f, s, face: face as 1 | -1, nx }))), nx > 0)
  }
  // The outer end of the sheet, seen once it is rolled.
  grid([1, -1].map((face) => Array.from({ length: NX + 1 }, (_, j) => ({ f: j / NX, s: D, face: face as 1 | -1, nx: 0 }))), side > 0)
  const g = new BufferGeometry()
  g.setIndex(index)
  for (const name of ['position', 'normal']) g.setAttribute(name, new Float32BufferAttribute(pts.length * 3, 3).setUsage(DynamicDrawUsage))
  // A hand-stretched sheet: no straight edge anywhere.
  const place = pts.map((v) => {
    const x = side * v.f * half(v.s) * (1 + 0.012 * Math.sin(v.s * 5.1 + side) + 0.008 * Math.sin(v.s * 11.7))
    const corner = 0.1 * Math.abs(x / (W / 2)) ** 6
    const near = 0.03 + 0.022 * Math.sin(x * 4.3) + 0.012 * Math.sin(x * 9.1 + 1) + corner
    const far = 0.03 + 0.024 * Math.sin(x * 3.7 + 2) + 0.012 * Math.sin(x * 8.3) + corner
    const s = near + (v.s / D) * (D - near - far)
    const rim = Math.max(Math.abs((2 * v.s) / D - 1), v.f * 0.98) ** 10
    return { x, s, up: THICK * (0.75 + 0.35 * Math.sin(x * 6 + v.s * 5) * Math.sin(v.s * 7.3 - x * 2)) * (1 - 0.45 * rim) }
  })
  g.setAttribute('uv', new Float32BufferAttribute(place.flatMap((v) => [0.5 + (v.x / W) * 0.94, 0.03 + (v.s / D) * 0.94]), 2))
  const update = () => {
    const p = g.attributes.position.array as Float32Array
    const n = g.attributes.normal.array as Float32Array
    for (let i = 0; i < pts.length; i++) {
      const v = pts[i]
      curve(place[i].s, v.face > 0 ? place[i].up : 0, at)
      p[i * 3] = place[i].x
      p[i * 3 + 1] = at.y
      p[i * 3 + 2] = at.z
      n[i * 3] = v.nx
      n[i * 3 + 1] = v.nx ? 0 : Math.cos(at.a) * v.face
      n[i * 3 + 2] = v.nx ? 0 : -Math.sin(at.a) * v.face
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
  }
  update()
  return { g, update }
}

/** The cooked skin: the real mlewi, shown in growing brown patches over the raw roll. Its own copy of the
 *  material, so the cooked ones in the opening stay cooked. */
type Heat = { under: { value: number }; over: { value: number } }
const heat: Heat = { under: { value: 1 }, over: { value: 1 } }
function toasted(mat: MeshStandardMaterial, h: Heat) {
  const m = mat.clone()
  m.onBeforeCompile = (s) => {
    s.uniforms.uUnder = h.under
    s.uniforms.uOver = h.over
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHere = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHere;\nuniform float uUnder;\nuniform float uOver;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // The brown comes in patches over dough coloured skin.
        float low = smoothstep(0.0, 1.0, (-vHere.y / 0.85 + 0.35) / 0.7);
        float done = smoothstep(0.2, 1.0, mix(uOver, uUnder, low));
        float grain = 0.5 + 0.2 * sin(vHere.x * 5.0 + 2.0 * sin(vHere.z * 1.7)) + 0.16 * sin(vHere.z * 3.1 + vHere.y * 6.0 + 1.5 * sin(vHere.x * 3.0)) + 0.14 * sin(vHere.z * 9.0 - vHere.x * 11.0);
        float lightness = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        vec3 pale = vec3(0.78, 0.585, 0.38) * (0.8 + 0.35 * smoothstep(0.02, 0.45, lightness));
        diffuseColor.rgb = mix(pale, diffuseColor.rgb, smoothstep(0.0, 1.0, (done * 1.55 - 0.05 - grain) / 0.5));`,
      )
  }
  return m
}

/** Half a cooked mlewi with its filling, centred on its axis, the cut at x = 0. `R` is the radius of the roll. */
/** lite: the lighter bread and no shadow, for the extra ones of a big order. */
export function Cooked({ side, R, ids, changing, inner, lite }: { side: number; R: number; ids: string[]; changing?: Heat; inner?: (g: Group | null) => void; lite?: boolean }) {
  useFood()
  const f = food('mlewi')
  const mat = useMemo(() => (f && changing ? toasted(f.mat, changing) : f?.mat), [f, changing])
  if (!f) return null
  // In the model the roll runs along z and the cut faces +z. The halves mirror each other, so they meet without a step.
  return (
    <group scale-x={-side}>
      <group rotation-y={Math.PI / 2} scale={[R * 0.97, R * 1.24, (W / 2 + 0.03) / 5.37]}>
      <mesh geometry={(lite && f.piece) || f.heap} material={mat} castShadow={!lite} receiveShadow frustumCulled={false} />
      <group ref={inner}>
        <Filling ids={ids} side={side} few={lite} />
      </group>
      </group>
    </group>
  )
}
export const radiusOf = (n: number) => Math.sqrt((0.15 + 0.013 * n) ** 2 + (D * 0.045) / Math.PI)

/** A cook's knife, seen along its edge. The point looks away from us. */
const BLADE = (() => {
  const s = new Shape()
  s.moveTo(-0.95, -0.2)
  s.quadraticCurveTo(-0.5, 0.1, -0.1, 0.12)
  s.lineTo(0.8, 0.12)
  s.lineTo(0.8, -0.16)
  s.quadraticCurveTo(0, -0.25, -0.95, -0.2)
  const g = new ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false, curveSegments: 10 })
  return g.translate(0, 0, -0.011).rotateY(-Math.PI / 2)
})()
/** Above 1 on purpose: the picture of the dough is a little too orange for raw bread. */
const DOUGH = new Color().setRGB(1.06, 1.12, 1.3)
const pos = new Vector3()
const turn = new Quaternion()
const from = new Vector3()
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const back = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2)

export function Bread() {
  const touring = useBuild((s) => s.mode === 'tour')
  const dish = useBuild((s) => s.dish)
  const parts = useBuild((s) => (s.mode === 'tour' ? s.tourParts : s.parts))
  const ids = useMemo(() => present(parts).map((p) => p.itemId), [parts])
  const halves = useMemo(() => [-1, 1].map((side) => ({ side, ...sheet(side) })), [])
  const groups = useRef<(Group | null)[]>([])
  const outer = useRef<(Group | null)[]>([])
  const was = useRef(touring)
  const all = useRef<Group>(null)
  const knife = useRef<Group>(null)
  const flip = useRef<Group>(null)
  const shift = useRef<Group>(null)
  const plate = useRef<Mesh>(null)
  const seen = useRef(-1)
  const raw = useRef<(Mesh | null)[]>([])
  const ends = useRef<(Group | null)[]>([])
  const skins = useRef<(Group | null)[]>([])
  const fills = useRef<(Group | null)[]>([])
  useFood()
  const dough = surface('dough')
  const steel = surface('steel')
  const plateMat = useMemo(() => {
    const m = new MeshStandardMaterial({ map: steel, bumpMap: steel, bumpScale: 0.5, color: steel ? '#f3e6d8' : '#57504a', roughness: 0.44, metalness: 0.3 })
    // Brightest where the mlewi lies, darker towards the edges.
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar = position.xz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFar;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(1.15, 0.42, smoothstep(0.4, 4.2, length(vFar)));')
    }
    return m
  }, [steel])
  const R0 = radiusOf(ids.length)
  const sauce = food(sauceOf(ids))
  useLayoutEffect(() => void (seen.current = -1))
  useEffect(() => () => halves.forEach((h) => h.g.dispose()), [halves])

  useFrame(() => {
    if (seen.current === rig.v && was.current === touring) return
    seen.current = rig.v
    was.current = touring
    // In the opening a copy stands in front instead, see Opening.
    const away = touring && tour.p === 0
    all.current!.visible = !away
    if (away) return
    const lying = !touring || tour.p >= 0.125
    halves.forEach(({ side }, i) => {
      const g = outer.current[i]!
      if (lying) return void (g.position.set(0, 0, 0), g.quaternion.identity())
      // Turns around the middle of the half, not around a corner of the table.
      liePose(side, wrap(dish - tour.slide), pos, turn)
      g.quaternion.copy(turn)
      g.position.set((-side * W) / 4, -outerRadius(), -(FRONT - D)).applyQuaternion(turn).add(pos)
    })
    const rolled = rig.S >= D - 0.001
    const most = Math.max(rig.under, rig.over)
    // During the first fifth of the browning the skin swells out through the raw roll, both in the colour of dough.
    const cover = rolled ? Math.min(1, most / 0.2) : 0
    const done = cover === 1
    heat.under.value = rig.under
    heat.over.value = rig.over
    halves.forEach((h, i) => {
      if (!done) h.update()
      raw.current[i]!.visible = !done
      // The raw roll draws back a little, so the cooked skin always lies outside it.
      const k = 1 - 0.13 * cover
      skins.current[i]!.scale.set(1, 0.9 + 0.1 * cover, 0.9 + 0.1 * cover)
      raw.current[i]!.scale.set(1, k, k)
      raw.current[i]!.position.set(0, outerRadius() * (1 - k), (FRONT - D) * (1 - k))
      ends.current[i]!.visible = rolled && !done
      skins.current[i]!.visible = cover > 0
      // Once the colour covers the table there is nothing to cast a shadow on.
      skins.current[i]!.traverse((o) => void (o.castShadow = rig.stand < 0.5))
      fills.current[i]!.visible = rig.cut > 0.02 || (touring && !lying) // pressed shut, nothing sticks out
    })
    const { cut, pack, squash } = rig
    const z0 = FRONT - D
    // Knife: first third. Then the halves turn their cut ends to the visitor.
    const open = back((cut - 0.38) / 0.62)
    halves.forEach(({ side }, i) => {
      const g = groups.current[i]!
      g.position.set(side * (W / 4 + (0.43 - W / 4) * open), 0, z0 + 1.15 * open)
      g.rotation.set(0, side * (Math.PI / 2 - 0.2) * open, 0)
      g.scale.setScalar(1)
      if (!rig.stand) return
      // From lying on the table to standing in front of the colour, around the middle of the half.
      const t = rig.stand
      const R = outerRadius()
      const { at, count } = useBuild.getState()
      const k = 1 + (standPose(side, pos, turn, at, count) - 1) * t
      // The target is on the page; here we are inside the plate's hop and shift.
      pos.y -= rig.lift + 0.07 * rig.move
      pos.z -= 1.15 * rig.move - rig.from * rig.come
      from.copy(g.position).setY(R).lerp(pos, t)
      from.y += 0.25 * Math.sin(Math.PI * t)
      g.quaternion.slerp(turn, t)
      g.scale.setScalar(k)
      g.position.copy(from).sub(pos.set(0, R * k, 0).applyQuaternion(g.quaternion))
    })
    // Turns around its own middle, so a flip is a flip and not a swing.
    const R = outerRadius()
    flip.current!.position.set(0, R + rig.lift + 0.07 * rig.move, z0 + 1.15 * rig.move - rig.from * rig.come)
    flip.current!.rotation.x = rig.spin
    shift.current!.position.set(0, -R, -z0)
    plate.current!.visible = rig.plate > 0
    plate.current!.position.set(16 * (1 - rig.plate), 0.035, z0 + 1.15)
    const k = knife.current!
    k.visible = cut > 0 && cut < 0.6
    k.rotation.set(0.1, 0.16, 0)
    k.position.set(0, 0.07 * rig.move + 1.25 - 1.0 * ease(cut / 0.25) + 1.6 * ease((cut - 0.3) / 0.25), z0 + 1.15 * rig.move)
    const a = all.current!
    a.scale.set(1 + 0.02 * squash, 1 - 0.16 * squash, 1 + 0.08 * squash)
    const p = ease(pack)
    a.position.set(1.1 * p, 1.1 * Math.sin(Math.PI * p * 0.8), -2.2 * p)
    if (rig.stand) a.position.set(tour.seen.w * 0.34 * p, (HERO_Y + tour.seen.h * 0.45) * p, MIDDLE * p)
    // To the plate, and the next bread from the other side.
    a.position.x += (rig.send > 0 ? 1 : 1.3) * Math.max(4, tour.seen.w) * rig.send
    if (pack) a.scale.setScalar(Math.max(0.001, 1 - p))
    a.visible = pack < 1
  })

  return (
    <group ref={all}>
      <mesh ref={plate} visible={false} receiveShadow material={plateMat}>
        <boxGeometry args={[20, 0.07, 20]} />
      </mesh>
      {!touring && <Batch />}
      {!touring && <Steam />}
      <group ref={flip}>
        <group ref={shift}>
      {halves.map(({ side, g }, i) => (
        <group key={side} ref={(el) => void (outer.current[i] = el)}>
        <group ref={(el) => void (groups.current[i] = el)} position={[(side * W) / 4, 0, FRONT - D]}>
          <group position={[(-side * W) / 4, 0, -(FRONT - D)]}>
            <mesh ref={(el) => void (raw.current[i] = el)} geometry={g} castShadow receiveShadow frustumCulled={false}>
              <meshStandardMaterial key={dough ? 1 : 0} map={dough} bumpMap={dough} bumpScale={1.1} color={dough ? DOUGH : '#ead8b8'} roughness={0.72} />
            </mesh>
            <group ref={(el) => void (ends.current[i] = el)} position={[side * (W / 2 - 0.09), R0, FRONT - D]} rotation-y={(side * Math.PI) / 2} scale={R0 * 0.78}>
              {sauce && <mesh geometry={GROUND[0]} material={sauce.sauce ?? sauce.mat} />}
            </group>
            <group ref={(el) => void (skins.current[i] = el)} position={[0, R0, FRONT - D]}>
              <Cooked side={side} R={R0} ids={ids} changing={heat} inner={(el) => void (fills.current[i] = el)} />
            </group>
          </group>
        </group>
        </group>
      ))}
        </group>
      </group>
      <group ref={knife} visible={false}>
        <mesh geometry={BLADE} castShadow>
          <meshStandardMaterial color="#d5d8da" roughness={0.25} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.07, 1.28]} rotation-x={Math.PI / 2 - 0.12} scale={[0.62, 1, 1.25]} castShadow>
          <capsuleGeometry args={[0.062, 0.62, 6, 14]} />
          <meshStandardMaterial color="#2c1a12" roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}

const spot = new Vector3()
/** The other mlewis of the order, waiting on the hot plate: off to the side until it slides in with them. */
function Batch() {
  const batch = useBuild((s) => s.batch)
  const at = useBuild((s) => s.at)
  const count = useBuild((s) => s.count)
  const cooked = useBuild((s) => s.cooked)
  const heats = useMemo(() => Array.from({ length: 6 }, (): Heat => ({ under: { value: 0 }, over: { value: 0 } })), [])
  const slots = useRef<(Group | null)[]>([])
  const halves = useRef<(Group | null)[]>([])
  const fills = useRef<(Group | null)[]>([])
  const z = useRef<number[]>([])
  const shown = useRef<boolean[]>([])
  const lastAt = useRef(at)
  useFrame((_, delta) => {
    const cooking = useBuild.getState().phase === 'cooking'
    const front = FRONT - D + 1.15
    const swapped = lastAt.current !== at ? lastAt.current : -1
    lastAt.current = at
    const open = back((rig.cut - 0.38) / 0.62)
    let rank = 0
    let still = true
    batch.forEach((ids, i) => {
      const g = slots.current[i]
      if (!g) return
      const on = i < count && i !== at && !!ids && (rig.plate > 0 || rig.stand > 0)
      g.visible = on
      if (!on) return void (shown.current[i] = false)
      const target = front - SPACE * ++rank
      // One that just left the table starts where it was, in front, and finds its place.
      if (!shown.current[i]) z.current[i] = i === swapped ? front : target
      shown.current[i] = true
      z.current[i] += (target - z.current[i]) * (1 - Math.exp(-Math.min(delta, 0.05) * 9))
      if (Math.abs(target - z.current[i]) > 0.003) still = false
      heats[i].under.value = cooked[i] ? 1 : rig.under
      heats[i].over.value = cooked[i] ? 1 : rig.over
      const R = radiusOf(ids!.length)
      const t = rig.stand
      g.position.set(t > 0 ? 0 : 16 * (1 - rig.plate), R + 0.07 + (cooking ? rig.lift : 0), z.current[i])
      g.rotation.set(cooking ? rig.spin : 0, 0, 0)
      ;[-1, 1].forEach((side, j) => {
        const h = halves.current[i * 2 + j]!
        fills.current[i * 2 + j]!.visible = rig.cut > 0.02
        // Cut together with the front one: the halves part a little.
        spot.set(side * (W / 4 + 0.12 * open), 0, 0)
        h.scale.setScalar(1)
        h.quaternion.identity()
        if (t > 0) {
          const k = 1 + (standPose(side, pos, turn, i, count) - 1) * t
          spot.add(g.position).lerp(pos, t)
          spot.y += 0.25 * Math.sin(Math.PI * t)
          h.quaternion.slerp(turn, t)
          h.scale.setScalar(k)
          spot.sub(g.position)
        }
        h.position.copy(spot)
      })
    })
    if (!still) invalidate()
  })
  return (
    <>
      {batch.map((ids, i) =>
        !ids || i >= count ? null : (
          <group key={i} ref={(el) => void (slots.current[i] = el)} visible={false}>
            {[-1, 1].map((side, j) => (
              <group key={side} ref={(el) => void (halves.current[i * 2 + j] = el)}>
                <group position-x={(-side * W) / 4}>
                  <Cooked side={side} R={radiusOf(ids.length)} ids={ids} changing={heats[i]} lite inner={(el) => void (fills.current[i * 2 + j] = el)} />
                </group>
              </group>
            ))}
          </group>
        ),
      )}
    </>
  )
}

/** A soft puff, drawn once: the picture of every wisp of steam. */
const PUFF = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  r.addColorStop(0, 'rgba(255,255,255,0.9)')
  r.addColorStop(0.45, 'rgba(255,255,255,0.35)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
})()
const WISPS = 22
/** Steam off the hot plate while it cooks: it shows the heat. Rises, spreads, fades; nothing when still. */
function Steam() {
  const group = useRef<Group>(null)
  const wisps = useMemo(
    () =>
      Array.from({ length: WISPS }, (_, i) => {
        const m = new SpriteMaterial({ map: PUFF, color: '#fff4e6', transparent: true, depthWrite: false, opacity: 0 })
        const sp = new Sprite(m)
        return { sp, m, x: ((i * 0.618) % 1) * 2.2 - 1.1, z: ((i * 0.37) % 1) - 0.5, t0: (i / WISPS) * 2.4, sway: 1 + (i % 3) }
      }),
    [],
  )
  useEffect(() => {
    wisps.forEach((w) => group.current!.add(w.sp))
    return () => wisps.forEach((w) => w.m.dispose())
  }, [wisps])
  useFrame(() => {
    const { phase } = useBuild.getState()
    // Strongest while it browns, gone when the plate leaves.
    const heat = phase === 'cooking' && rig.cut === 0 ? Math.min(1, rig.plate * rig.move * 1.4) * (0.35 + 0.65 * Math.max(rig.under, rig.over) ** 0.5) : 0
    group.current!.visible = heat > 0.01
    if (!group.current!.visible) return
    const behind = waitingCount(useBuild.getState()) * SPACE
    const front = FRONT - D + 1.15
    const now = performance.now() / 1000
    for (const w of wisps) {
      const t = ((now + w.t0) % 2.4) / 2.4
      w.sp.position.set(w.x + 0.12 * Math.sin(now * 0.9 * w.sway + w.t0 * 3) * t, outerRadius() * 1.6 + 0.15 + t * 1.3, front + w.z * (0.5 + behind) - behind / 2)
      w.sp.scale.setScalar(0.4 + t * 1.1)
      w.m.opacity = heat * 0.5 * Math.sin(Math.PI * t) ** 1.5
    }
  })
  return <group ref={group} />
}
