import { useEffect, useRef } from 'react'
import { invalidate, useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { PerspectiveCamera, Vector3 } from 'three'
import { reducedMotion } from '../kit/support'
import { paint } from '../ui/paint'
import { rig } from './rig'
import { useBuild } from './store'
import { applyTour, still, tour, MIDDLE } from './tour'

/** A camera position as plain numbers: what to look at, from how high, the box to keep on screen, and the
 *  pixels covered by the page above and below it. */
export type View = { at: [number, number, number]; high: number; /** Degrees around, to see it at an angle. */ side?: number; box: [number, number, number]; top: number; bottom: number }
const flat = (v: View) => [...v.at, (v.high * Math.PI) / 180, ((v.side ?? 0) * Math.PI) / 180, ...v.box, v.top, v.bottom]
const FOV = 32
const tan = Math.tan((FOV * Math.PI) / 360)
const hero = new Vector3(0, 0, MIDDLE)

function place(camera: PerspectiveCamera, w: number, h: number, v: number[]) {
  const [x, y, z, high, side, bw, bh, bd, top, bottom] = v
  const free = Math.max(80, h - top - bottom)
  const aspect = w / h
  const dist = Math.max((bh / 2 / tan) * (h / free), bw / 2 / (tan * aspect)) + bd / 2
  camera.fov = FOV
  camera.aspect = aspect
  camera.position.set(x + Math.cos(high) * Math.sin(side) * dist, y + Math.sin(high) * dist, z + Math.cos(high) * Math.cos(side) * dist)
  camera.lookAt(x, y, z)
  camera.setViewOffset(w, h, 0, -(top - bottom) / 2, w, h)
  camera.updateMatrixWorld()
  const seen = 2 * tan * Math.hypot(camera.position.x, camera.position.z - hero.z)
  tour.seen.w = seen * aspect
  tour.seen.h = seen
}

/** Smooth path through the keys that never overshoots them (monotone cubic), so the scroll has no steps in it. */
function path(keys: [number, number[]][]) {
  const n = keys.length
  const dims = keys[0][1].length
  const slope = keys.map(() => new Array<number>(dims).fill(0))
  for (let d = 0; d < dims; d++)
    for (let i = 1; i < n - 1; i++) {
      const a = (keys[i][1][d] - keys[i - 1][1][d]) / (keys[i][0] - keys[i - 1][0])
      const b = (keys[i + 1][1][d] - keys[i][1][d]) / (keys[i + 1][0] - keys[i][0])
      slope[i][d] = a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    }
  return (p: number) => {
    let i = 0
    while (i < n - 2 && p > keys[i + 1][0]) i++
    const [p0, a] = keys[i]
    const [p1, b] = keys[i + 1]
    const h = p1 - p0
    const t = Math.min(1, Math.max(0, (p - p0) / h))
    const t2 = t * t
    const t3 = t2 * t
    return a.map((v, d) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * slope[i][d] + (3 * t2 - 2 * t3) * b[d] + (t3 - t2) * h * slope[i + 1][d])
  }
}

/** One camera for everything. In the tour it follows the scroll, in the builder it moves from view to view. */
export function Director({ keys, goal, time }: { keys: [number, View][]; goal: View; time: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const mode = useBuild((s) => s.mode)
  const now = useRef<number[] | null>(null)
  const screen = useRef('')
  const keyed = JSON.stringify(keys)
  const aim = JSON.stringify(goal)
  const along = useRef<(p: number) => number[]>(null)

  useEffect(() => {
    screen.current = `${size.width}x${size.height}`
    along.current = path(keys.map(([p, v]) => [p, flat(v)]))
    tour.dirty = true
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `keyed` stands for the keys
  }, [keyed, size, mode])

  useFrame((_, delta) => {
    if (mode !== 'tour' || !along.current) return
    if (!tour.auto) {
      const goal = reducedMotion() ? still(tour.goal) : tour.goal
      const gap = goal - tour.p
      if (gap) {
        // A soft tail, and a top speed: a hard flick may not race through the story (about 5 s from end to end).
        tour.p = Math.abs(gap) < 0.0003 || reducedMotion() ? goal : tour.p + Math.sign(gap) * Math.min(Math.abs(gap) * (1 - Math.exp(-Math.min(delta, 1 / 30) * 9)), 0.2 * Math.min(delta, 1 / 30))
        tour.dirty = true
      }
    }
    if (!tour.dirty) return
    tour.dirty = false
    applyTour()
    now.current = along.current(tour.p)
    place(camera, size.width, size.height, now.current)
    paint(camera, size)
    if (tour.p !== tour.goal && !tour.auto && !reducedMotion()) invalidate()
  }, -1)

  // While somebody builds, the page follows the rig: the steel and the colour change what is readable.
  const drawn = useRef(-1)
  useFrame(() => {
    if (mode !== 'build' || drawn.current === rig.v) return
    drawn.current = rig.v
    paint(camera, size)
  }, -1)

  useEffect(() => {
    if (mode !== 'build') return
    const end = flat(goal)
    const draw = () => {
      place(camera, size.width, size.height, now.current!)
      paint(camera, size)
      invalidate()
    }
    const s = `${size.width}x${size.height}`
    const jump = !now.current || screen.current !== s || reducedMotion()
    screen.current = s
    if (jump) {
      now.current = end
      draw()
      return
    }
    const start = [...now.current!]
    const t = { k: 0 }
    const tween = gsap.to(t, {
      k: 1,
      duration: time,
      ease: 'power2.inOut',
      onUpdate: () => {
        now.current = start.map((v, i) => v + (end[i] - v) * t.k)
        draw()
      },
    })
    return () => void tween.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `aim` stands for the goal
  }, [camera, size, aim, time, mode])
  return null
}
