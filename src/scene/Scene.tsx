import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { invalidate, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { MeshStandardMaterial, Vector3, Vector4, type Group, type Mesh } from 'three'
import { Lights, type LightName } from '../kit/Lights'
import { Stage } from '../kit/Stage'
import { Tappable } from '../kit/Tappable'
import { sound } from '../kit/sound'
import { reducedMotion } from '../kit/support'
import { names } from '../ui/paint'
import { Bread } from './Bread'
import { Director, type View } from './Director'
import { Heap } from './Heap'
import { ITEMS } from './items'
import { Opening } from './Opening'
import { DISHES } from '../content/dishes'
import { Loader, food, surface, useFood } from './models'
import { Portion, type Lift, pouring } from './Portion'
import { D, FRONT, SPACE, W, dragRoll, failToClose, releaseRoll, rig, setCore, skip } from './rig'
import { present, useBuild, waitingCount } from './store'
import { MIDDLE, arrive, beat, startBuild, tour, clothUp } from './tour'

export const LIGHT: LightName = 'kitchen'

/** Phone: bread on top, three rows of four bowls in thumb reach, the sauces first. Wide screens: two rows of six, one row when it is low. */
export const SMALL = 0.86
function useLayout() {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const tall = aspect < 1.1
  const cols = tall ? 4 : aspect < 1.9 ? 6 : 12
  // A short phone shows everything smaller but has room at the sides: spread out, so the names do not touch.
  const gap = tall ? Math.min(0.92, Math.max(0.71, 0.71 + (aspect - 0.462) * 2.1)) : cols === 6 ? 0.82 : 0.66
  const spots = ITEMS.map((_, i): [number, number, number] => [((i % cols) - (cols - 1) / 2) * gap, 0.12, FRONT + (tall ? 0.56 : 0.66) + Math.floor(i / cols) * (tall ? 0.88 : 1)])
  return { tall, spots, width: Math.max(W, cols * gap) + (tall ? 0.24 : 1), front: spots.at(-1)![2] + 0.6 }
}

/** Every ingredient once, the top one first: the order in which they lift off. */
const kindsOf = (parts: { itemId: string }[]) => [...new Set(parts.map((p) => p.itemId))].reverse()

function Bowls({ spots, size }: { spots: [number, number, number][]; size: number }) {
  const mode = useBuild((s) => s.mode)
  const filling = useBuild((s) => s.phase === 'fill')
  const open = useBuild((s) => (s.mode === 'build' ? s.phase === 'fill' : s.spot === 'end'))
  const add = useBuild((s) => s.add)
  const tourParts = useBuild((s) => s.tourParts)
  const g = useRef<Group>(null)
  const first = useRef<Group>(null)
  const heaps = useRef<(Group | null)[]>([])
  const kinds = kindsOf(tourParts)

  useLayoutEffect(() => {
    if (mode !== 'build') return
    const t = gsap.to(g.current!.position, { z: filling ? 0 : 2.6, duration: reducedMotion() ? 0 : 0.5, ease: filling ? 'power2.out' : 'power2.in', onUpdate: () => invalidate() })
    return () => void t.kill()
  }, [filling, mode])
  // During the scroll the bowls slide in, and stay empty until their ingredient has come down.
  useFrame(() => {
    const at = g.current!.position
    if (mode === 'tour') at.z = 2.6 * (1 - beat.bowls(tour.p))
    g.current!.visible = at.z < 2.55
    ITEMS.forEach((it, i) => {
      const k = kinds.indexOf(it.id)
      heaps.current[i]!.visible = !pouring.has(it.id) && (mode === 'build' || k < 0 || beat.home(tour.p, k, kinds.length) >= 0.995)
    })
  })
  // The harissa moves once, as an invitation.
  useEffect(() => {
    if (reducedMotion() || !open || mode !== 'tour') return
    const t = gsap.to(first.current!.position, { y: 0.16, duration: 0.18, delay: 0.5, yoyo: true, repeat: 3, ease: 'power2.out', onUpdate: () => invalidate() })
    return () => void t.kill()
  }, [open, mode])

  return (
    <group ref={g}>
      {ITEMS.map((item, i) => {
        return (
          <group key={item.id} position={[spots[i][0], 0, spots[i][2]]} scale={size}>
            <group ref={i ? undefined : first}>
              <Tappable
                name={`item-${item.id}`}
                hit={[0.65, 0.4, 0.94]}
                disabled={!open}
                onTap={() => {
                  const ok = mode === 'tour' ? startBuild(undefined, item.id) : add(item.id)
                  if (ok) sound.pick()
                  else sound.refuse()
                  return ok
                }}
              >
                <Heap id={item.id} inner={(el) => void (heaps.current[i] = el)} />
              </Tappable>
            </group>
          </group>
        )
      })}
    </group>
  )
}

const spot = new Vector3()
/** The names under the bowls are plain page text (see App), moved only when the camera moves. */
function Tags({ spots }: { spots: [number, number, number][] }) {
  const last = useRef('')
  useFrame(({ camera, size }) => {
    const key = camera.matrixWorld.elements.join() + size.width + size.height + spots.length + spots.at(-1)![2]
    if (key === last.current) return
    last.current = key
    ITEMS.forEach((item, i) => {
      const el = document.getElementById(`tag-${item.id}`)
      if (!el) return void (last.current = '')
      spot.set(spots[i][0], 0, spots[i][2] + 0.4).project(camera)
      el.style.left = `${((spot.x + 1) / 2) * size.width}px`
      el.style.top = `${((1 - spot.y) / 2) * size.height}px`
    })
  })
  return null
}

const look = new Vector3()
/** Swipe up on the bread and it follows the finger. */
function Swipe() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const down = (e: ThreeEvent<PointerEvent>) => {
    if (useBuild.getState().mode !== 'build') return
    if (useBuild.getState().phase !== 'fill') return skip()
    const y0 = e.nativeEvent.clientY
    const id = e.nativeEvent.pointerId
    const dist = camera.position.distanceTo(e.point)
    const fov = ((camera as unknown as { fov: number }).fov * Math.PI) / 180
    // Screen pixels to distance on the table, which is seen at an angle.
    const perPixel = (2 * Math.tan(fov / 2) * dist) / size.height / Math.max(0.3, -camera.getWorldDirection(look).y)
    let moved = false
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return
      const up = y0 - m.clientY
      moved ||= up > 10
      if (moved) dragRoll((up - 10) * perPixel)
    }
    const end = (m: PointerEvent) => {
      if (m.pointerId !== id) return
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', end)
      if (moved) releaseRoll()
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
  }
  return (
    <mesh name="bread" visible={false} position={[0, 0.02, FRONT - D / 2 + 0.1]} onPointerDown={down}>
      <boxGeometry args={[W + 0.5, 0.04, D + 0.3]} />
    </mesh>
  )
}

/** Draws a tiny copy of everything that has just been loaded, so no tap has to wait for the graphics card. */
function Warm() {
  const loaded = useFood()
  const g = useRef<Group>(null)
  const left = useRef(0)
  const { gl, scene, camera } = useThree()
  useLayoutEffect(() => {
    left.current = 3
    invalidate()
    // Also what is hidden for now: the marble, the hot steel, the browning skin.
    void gl.compileAsync(scene, camera)
  }, [loaded, gl, scene, camera])
  useFrame(() => {
    g.current!.visible = left.current > 0
    if (left.current-- > 0) invalidate()
  })
  return (
    <group ref={g} scale={0.0006} position={[0, 0.01, FRONT - D / 2]}>
      {ITEMS.map((i) => {
        const f = food(i.id)
        return (
          f && (
            <group key={i.id}>
              <mesh geometry={f.heap} material={f.mat} castShadow receiveShadow frustumCulled={false} />
              {f.sauce && <mesh geometry={f.piece} material={f.sauce} receiveShadow frustumCulled={false} />}
              <instancedMesh args={[f.piece ?? f.heap, f.many, 1]} castShadow receiveShadow frustumCulled={false} />
            </group>
          )
        )
      })}
    </group>
  )
}

/** Keeps the size of the roll in step with how much is inside. */
function Keeper() {
  const n = useBuild((s) => present(s.mode === 'tour' ? s.tourParts : s.parts).length)
  const overfull = useBuild((s) => s.overfull)
  useEffect(() => setCore(n), [n])
  useEffect(() => {
    if (overfull) failToClose()
  }, [overfull])
  return null
}

/** Floured marble. In the opening there is only colour: the stone appears where the cloth has already left. */
const cloth = { edge: { value: new Vector4(1e6, 1e6, 1, 1) } }
function Table() {
  useFood()
  const marble = surface('marble')
  const ref = useRef<Mesh>(null)
  const sun = useThree((s) => s.scene)
  const mat = useMemo(() => {
    const m = new MeshStandardMaterial({ map: marble, roughness: 0.62, envMapIntensity: 0.55, transparent: true })
    m.onBeforeCompile = (s) => {
      s.uniforms.uCloth = cloth.edge
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uCloth;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (gl_FragCoord.y > mix(uCloth.x, uCloth.y, gl_FragCoord.x / uCloth.z)) discard;')
        // Far away the stone melts into the colour of the page.
        .replace('#include <opaque_fragment>', 'diffuseColor.a = smoothstep(9.0, 4.5, length(vFar));\n#include <opaque_fragment>')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFar;')
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar = position.xy;')
    }
    return m
  }, [marble])
  useFrame(({ gl }) => {
    const build = useBuild.getState().mode === 'build'
    const t = build ? 1 - rig.stand : beat.lie(tour.p)
    ref.current!.visible = build ? rig.stand < 0.999 : tour.p > 0
    // The same slanted edge as #cloth in styles.css, in pixels counted from the bottom.
    const w = gl.domElement.width
    const h = gl.domElement.height
    const up = clothUp() * 1.09
    cloth.edge.value.set(h * (up - 0.09), h * up, w, h)
    // In the opening the light comes from the front, on the standing mlewi. Then it climbs above the table.
    sun.getObjectByName('sun')?.position.set(-3 - 1 * t, 4.5 + 2.7 * t, 6.5 - 2 * t)
  })
  return (
    <mesh ref={ref} receiveShadow rotation-x={-Math.PI / 2} position={[0, -0.012, -1]} material={mat}>
      <planeGeometry args={[18, 18]} />
    </mesh>
  )
}

/** The visitor's own unfinished mlewi waits on the empty bread, and shrinks away when the scroll goes back up. */
function Own({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null)
  useFrame(() => {
    const k = useBuild.getState().mode === 'build' ? 1 : beat.own(tour.p)
    g.current!.visible = k > 0.01
    g.current!.scale.setScalar(Math.max(0.01, k))
    g.current!.position.set(0, 0, -(1 - k))
  })
  return <group ref={g}>{children}</group>
}

function World() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    if (new URLSearchParams(location.search).has('probe')) Object.assign(window, { __scene: scene })
  }, [scene])
  const { tall, spots, width, front } = useLayout()
  const { h, small } = useThree(useShallow((s) => ({ h: s.size.height, small: s.size.height < 480 })))
  // The canvas reaches under the browser bar of a phone, the page text does not.
  const track = document.querySelector<HTMLElement>('.track')
  const safe = Math.max(0, h - ((track?.offsetHeight ?? h * 8) - h) / 7)
  const parts = useBuild((s) => s.parts)
  const tourParts = useBuild((s) => s.tourParts)
  const mode = useBuild((s) => s.mode)
  const phase = useBuild((s) => s.phase)
  const back = FRONT - D - 0.15
  const waiting = useBuild(waitingCount)
  const moving = phase === 'rolling' || phase === 'cooking'
  const kinds = kindsOf(tourParts)
  const n = kinds.length

  const head = small ? 54 : 72
  const fill: View = {
    at: [0, 0, (back + front) / 2],
    high: tall ? 62 : 49,
    box: [width, (front - back) * (tall ? 0.9 : 0.8), 0.5],
    top: head,
    bottom: (small ? 92 : 176) + safe,
  }
  // With several, the ones waiting behind on the plate must be in view too.
  const behind = phase === 'cooking' ? waiting * SPACE : 0
  const work: View = { at: [0, 0.22, FRONT - D + 1.1 - behind / 2], high: 43.5, box: [moving ? W + 0.45 : 2, 1.9, 1 + behind], top: head, bottom: (small ? 92 : 190) + safe }

  const room = (top: number, bottom: number) => ({ top: Math.max(head, h * top), bottom: h * bottom + safe })
  const shown: View = { at: [0, 1.5, MIDDLE], high: 3, box: tall ? [1.7, 1.9, 0] : [2.6, 1.75, 0], ...room(tall ? 0.3 : 0.37, tall ? 0.2 : 0.16) }

  // Where each ingredient hangs: a column on a phone, a row on a wide screen.
  const column = 0.95 + (n - 1) * 0.95
  const holds = kinds.map((_, k): [number, number, number] =>
    tall ? [k % 2 ? -0.62 : 0.62, 0.95 + (n - 1 - k) * 0.95, -1] : [(k - (n - 1) / 2) * 1.55, 1.8 + (k % 2 ? 0 : 0.3), -1],
  )
  names.length = 0
  holds.forEach(([x, y, z]) => names.push({ at: tall ? [x > 0 ? -0.72 : 0.72, y, z] : [x, y - 0.66, z] }))

  const apart: View = {
    at: [0, tall ? column / 2 + 0.1 : 1.05, -1],
    high: 19,
    box: tall ? [2.95, column + 1.5, 0.4] : [n * 1.55 + 0.6, 3.1, 0.4],
    ...room(0.02, 0.02),
  }
  const keys: [number, View][] = [
    [0, { at: [0, 1.5, MIDDLE], high: 3, box: tall ? [1.7, 2.12, 0] : [1.5, 1.9, 0], ...room(tall ? 0.31 : 0.2, tall ? 0.21 : small ? 0.14 : 0.2) }],
    [0.13, { at: [0, 0.2, MIDDLE], high: 52, side: tall ? -42 : -24, box: [tall ? 2.45 : 3.1, 1.9, 0.5], ...room(0.2, 0.12) }],
    [0.25, { at: [0, 0.15, MIDDLE + 0.1], high: 46, side: tall ? -36 : -18, box: [tall ? 2.3 : 2.75, 1.7, 0.5], ...room(0.2, 0.12) }],
    [0.38, { at: [0, 0.05, MIDDLE + 0.9], high: 33, side: -6, box: [2.9, 1.9, 0.5], ...room(0.1, 0.22) }],
    [0.5, { at: [0, 0, MIDDLE + 1.2], high: 45, box: [2.95, 2.1, 0.5], ...room(0.1, 0.22) }],
    [0.63, apart],
    [0.82, apart],
    [0.95, fill],
    [1, fill],
  ]

  const seen: Record<string, number> = {}
  let layer = 0
  return (
    <>
      <Director keys={keys} goal={phase === 'fill' ? fill : moving ? work : shown} time={phase === 'fill' ? 0.7 : 1.1} />
      <Lights name={LIGHT} />
      <Table />
      <Warm />
      <Swipe />
      <Keeper />
      <Opening />
      <Bread />
      {mode === 'tour' &&
        tourParts.map((part, i) => {
          const twin = (seen[part.itemId] = (seen[part.itemId] ?? -1) + 1)
          const k = kinds.indexOf(part.itemId)
          const at = holds[k]
          const lift: Lift = { k, n, at: [at[0] + twin * 0.26, at[1] - twin * 0.12, at[2] + twin * 0.2], size: tall ? 1.15 : 1.2 }
          return <Portion key={part.uid} part={part} from={spots[ITEMS.findIndex((it) => it.id === part.itemId)]} layer={i} lift={lift} />
        })}
      <Own>
        {parts.map((part) => {
          const i = ITEMS.findIndex((it) => it.id === part.itemId)
          return <Portion key={part.uid} part={part} from={spots[i]} layer={part.leaving ? layer : layer++} />
        })}
      </Own>
      <Bowls spots={spots} size={tall ? SMALL : 1} />
      <Tags spots={spots} />
    </>
  )
}

export default function Scene({ onReady, onLost }: { onReady: () => void; onLost: () => void }) {
  useEffect(() => {
    if (new URLSearchParams(location.search).has('probe')) Object.assign(window, { __rig: rig, __tour: tour, __build: useBuild })
  }, [])
  return (
    <Stage onReady={() => {}} onLost={onLost}>
      <Loader
        first={DISHES[0].parts}
        onFirst={() => {
          onReady()
          arrive()
        }}
        onFail={onLost}
      />
      <World />
    </Stage>
  )
}
