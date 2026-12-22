import { invalidate } from '@react-three/fiber'
import gsap from 'gsap'
import { Quaternion, Vector3 } from 'three'
import { DISHES } from '../content/dishes'
import { sound } from '../kit/sound'
import { reducedMotion } from '../kit/support'
import { D, FRONT, W, again, outerRadius, reopen, rig } from './rig'
import { useBuild } from './store'

/** The opening and the unmaking. `p` is the share of the scroll, 0 is the opening, 1 is the empty bread. */
export const tour = {
  goal: 0,
  p: 0,
  /** Which mlewi is in front. Not a whole number while the finger moves it. Endless in both directions. */
  slide: 0,
  /** Arrival from the right: 1 outside, 0 in place. */
  enter: 1,
  /** 1: the four stand in a line together (the first moment). 0: one in front, the others at the edges. */
  intro: 0,
  /** 0 to 1: the line-up drops in, one after another. */
  drop: 1,
  /** Into the basket: 0 in place, 1 gone. */
  fly: 0,
  /** A tap turns it once around itself. */
  turn: 0,
  /** The colour lifts once at the bottom: there is something under it. */
  peek: 0,
  /** Drives itself for a moment (Modifier), the scroll is ignored. */
  auto: false,
  dirty: true,
  /** Width and height of what the camera sees where the mlewi stands. */
  seen: { w: 1.5, h: 3 },
}
export const wake = () => {
  tour.dirty = true
  invalidate()
}

export const seg = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** The storyboard, as numbers. Every moment of the unmaking reads from here. */
export const beat = {
  cloth: (p: number) => seg(p, 0.015, 0.11),
  dive: (p: number) => smooth(seg(p, 0, 0.055)),
  lie: (p: number) => smooth(seg(p, 0.01, 0.125)),
  brown: (p: number) => 1 - seg(p, 0.14, 0.245),
  unroll: (p: number) => 1 - smooth(seg(p, 0.25, 0.5)) * 0.35 - seg(p, 0.25, 0.5) * 0.65,
  rise: (p: number, k: number, n: number) => smooth(seg(p, 0.53 + (k * 0.19) / n, 0.53 + (k * 0.19) / n + 0.1)),
  home: (p: number, k: number, n: number) => smooth(seg(p, 0.825 + (k * 0.035) / n, 0.825 + (k * 0.035) / n + 0.085)),
  bowls: (p: number) => smooth(seg(p, 0.79, 0.9)),
  own: (p: number) => smooth(seg(p, 0.955, 0.985)),
}
/** How far the colour has lifted off the table: 1 is gone. The scroll lifts it, the finished mlewi brings it back. */
export const clothUp = () => (useBuild.getState().mode === 'build' ? 1 - rig.stand : beat.cloth(tour.p))
/** Reduced motion: the scroll shows these stills instead of moving. */
const STILLS = [0, 0.19, 0.5, 0.79, 1]
export const still = (p: number) => STILLS[p < 0.06 ? 0 : p < 0.32 ? 1 : p < 0.58 ? 2 : p < 0.86 ? 3 : 4]

/** Puts the bread where the scroll says. Same numbers as the builder, played backwards. */
export function applyTour() {
  const { p } = tour
  rig.S = p >= 0.4999 ? 0 : D * beat.unroll(p)
  rig.under = rig.over = beat.brown(p)
  rig.cut = rig.pack = rig.squash = rig.plate = rig.move = rig.lift = rig.spin = 0
  rig.v++
  const spot = p < 0.02 ? 'top' : p > 0.95 ? 'end' : 'way'
  if (useBuild.getState().spot !== spot) useBuild.setState({ spot })
}

export const MIDDLE = FRONT - D
/** Where the opening mlewi stands, above the table. */
export const HERO_Y = 1.5
const axis = new Vector3(0.4, 0.84, 0.36).normalize()
const X = new Vector3(1, 0, 0)
const standing = new Quaternion().setFromUnitVectors(X, axis)
const arriving = new Quaternion().setFromUnitVectors(X, new Vector3(0.75, -0.5, -0.2).normalize())
const mirrored = new Quaternion().setFromUnitVectors(X, new Vector3(0.4, -0.84, -0.36).normalize())
const lying = new Quaternion()
const around = new Quaternion()
const to = new Vector3()
export const wrap = (d: number) => {
  const n = DISHES.length
  return ((((d + n / 2) % n) + n) % n) - n / 2
}

/** The standing half, `d` places away from the middle. It rolls on its side, so moving it also turns it. */
/**
 * The belt (after the Sushi Verse reel): the mlewi in front stands big, its neighbours wait at the screen edges,
 * smaller and set back, so the range shows without a swipe. `i` places it in the line-up of the first moment.
 * Returns the size. At d = 0 and intro = 0 it is exactly heroPose.
 */
export function beltPose(d: number, i: number, pos: Vector3, q: Quaternion) {
  const { seen, intro } = tour
  const wide = seen.w > seen.h * 0.9
  const a = Math.abs(d)
  const near = Math.min(a, 1)
  const far = Math.max(0, a - 1)
  // One neighbour each side (four cannot sit evenly around one); the fourth waits off screen.
  const x = Math.sign(d) * seen.w * ((wide ? (d > 0 ? 0.53 : 0.555) : 0.56) * near + 0.4 * far)
  let size = 1 - (wide ? 0.3 : 0.4) * near - 0.2 * Math.min(far, 1)
  // They sit on a diagonal, in the two corners the leaning ring leaves free: left higher, right lower.
  // On a wide screen both stay below the giant word, or the first letter cannot be read.
  pos.set(x, HERO_Y + lift() + (wide ? (d > 0 ? -0.5 : -0.4) : d > 0 ? -0.7 : 0.56) * near, MIDDLE - 1.1 * near - 0.6 * far)
  // One full turn per place: every mlewi shows the same face when it stops.
  const spin = (d + tour.turn * (1 - near)) * Math.PI * 2
  if (intro > 0) {
    const n = DISHES.length
    const k = smooth(intro)
    const drop = smooth(seg(tour.drop, (i * 0.5) / n, (i * 0.5) / n + 0.5))
    // Wide: one row. Tall: two by two, filling the screen under the word.
    if (wide) line.set((i - (n - 1) / 2) * seen.w * 0.2, HERO_Y - 0.05 * seen.h + (i % 2 ? 0.035 : -0.035) * seen.h, MIDDLE)
    else line.set(((i % 2) - 0.5) * seen.w * 0.46, HERO_Y + (0.5 - Math.floor(i / 2)) * seen.h * 0.29 - 0.03 * seen.h, MIDDLE)
    line.y += (1 - drop) * seen.h * 0.9
    pos.lerp(line, k)
    size += ((wide ? 0.72 : 0.7) - size) * k
    q.copy(standing).premultiply(around.setFromAxisAngle(axis, spin * (1 - k) + (1 - drop) * 2.4))
    return size
  }
  q.copy(standing).premultiply(around.setFromAxisAngle(axis, spin))
  return size
}
const line = new Vector3()
/** A tap on the opening outside the mlewi in front: a neighbour comes to the front. Returns false when it hit the front one. */
export function tapBelt(fx: number, fy: number) {
  if (fy < 0.22 || fy > 0.78) return false
  const wide = tour.seen.w > tour.seen.h * 0.9
  const off = fx - 0.5
  if (Math.abs(off) < (wide ? 0.16 : 0.3)) return false
  nudge(Math.sign(off))
  return true
}
/** The line-up ends early on a tap or a swipe. */
export function skipIntro() {
  if (tour.intro <= 0) return false
  gsap.killTweensOf(tour, 'intro,drop')
  gsap.to(tour, { drop: 1, intro: 0, duration: 0.5, ease: 'power3.out', onUpdate: wake, onComplete: wake })
  return true
}

/** On tall screens the mlewi stands a little higher, so the row of its ingredients fits under it. */
const lift = () => (tour.seen.w < tour.seen.h * 0.9 ? 0.075 * tour.seen.h : tour.seen.w < tour.seen.h * 1.9 ? -0.066 * tour.seen.h : 0.01 * tour.seen.h)
export function heroPose(d: number, pos: Vector3, q: Quaternion) {
  const x = d * tour.seen.w * 1.06
  pos.set(x, HERO_Y + lift(), MIDDLE)
  q.copy(standing).premultiply(around.setFromAxisAngle(axis, x / 0.3 + tour.turn * Math.PI * 2))
}
/** The same half on its way to the table (side -1), and the other half coming to close it (side 1). */
export function liePose(side: number, d: number, pos: Vector3, q: Quaternion) {
  const t = beat.lie(tour.p)
  if (side < 0) heroPose(d, pos, q)
  else {
    pos.set(tour.seen.w * 0.5 + 1.6, HERO_Y + 1, MIDDLE)
    q.copy(arriving)
  }
  to.set((side * W) / 4, outerRadius(), MIDDLE)
  // The two cut faces meet only at the very end.
  pos.lerp(to, t)
  pos.x += side * 0.12 * Math.sin(Math.PI * t)
  q.slerp(lying, t)
}

/** One half of the visitor's own mlewi, standing in front of its colour: the same pose as in the opening, mirrored on the right. */
export function standPose(side: number, pos: Vector3, q: Quaternion, cell = 0, count = 1) {
  const wide = tour.seen.w > 2.6
  q.copy(side < 0 ? standing : mirrored)
  if (count < 2) {
    pos.set(side * (wide ? 0.62 : tour.seen.w * 0.305), HERO_Y - (wide ? 0.1 : 0.22) - side * 0.07, MIDDLE)
    return 1
  }
  // Several: a grid of smaller pairs, in reading order.
  const cols = wide ? (count <= 3 ? count : Math.ceil(count / 2)) : 2
  const rows = Math.ceil(count / cols)
  const row = Math.floor(cell / cols)
  const inRow = Math.min(cols, count - row * cols)
  const areaW = wide ? Math.min(tour.seen.w * 0.8, 5.2) : tour.seen.w * 0.98
  const areaH = wide ? 1.75 : PAIR_H * 1.8
  const k = Math.min(areaW / cols / PAIR_W, areaH / rows / PAIR_H, 0.8)
  const x = ((cell % cols) - (inRow - 1) / 2) * PAIR_W * k * 1.04
  const y = HERO_Y - (wide ? 0.1 : 0.3 - 0.14 * Math.max(0, rows - 2)) - (row - (rows - 1) / 2) * PAIR_H * k * 1.02
  pos.set(x + side * 0.5 * k, y - side * 0.07 * k, MIDDLE)
  return k
}
/** Room taken by one standing pair, at full size. */
const PAIR_W = 2.05
const PAIR_H = 1.55

/* The page around the 3D: where the scroll is, and holding it still while somebody builds. */
let track: HTMLElement | null = null
export function watchScroll(el: HTMLElement | null) {
  track = el
  if (!el) return
  const read = () => {
    const was = tour.goal
    tour.goal = seg(scrollY, el.offsetTop, el.offsetTop + range())
    // A jump (Menu button, reload) is not a scroll: do not play everything in between.
    if (gliding) return pin()
    if (Math.abs(tour.goal - was) > 0.45 && !tour.auto && useBuild.getState().mode === 'tour') tour.p = tour.goal
    // Past the open bread, going down: the story finishes by itself and stops on the table.
    else if (was < GLIDE && tour.goal >= GLIDE && !tour.auto && useBuild.getState().mode === 'tour' && tour.p < 0.97) return glide()
    document.documentElement.classList.toggle('past', scrollY > el.offsetTop + el.offsetHeight - 80)
    if (tour.goal !== was) {
      noPeek()
      wake()
    }
  }
  const block = (e: TouchEvent) => document.documentElement.classList.contains('locked') && !(e.target as Element).closest('.sheet') && e.cancelable && e.preventDefault()
  read()
  addEventListener('scroll', read, { passive: true })
  addEventListener('resize', read)
  addEventListener('touchmove', block, { passive: false })
  return () => {
    removeEventListener('scroll', read)
    removeEventListener('resize', read)
    removeEventListener('touchmove', block)
  }
}
/** Where the scroll lets go and the story plays on by itself: the bread is fully open. */
const GLIDE = 0.5
let gliding = false
/**
 * A hard flick used to fly past the table into the menu. From GLIDE the page holds still,
 * the story plays to the end at its own pace and lands on the table. The leftover flick is swallowed.
 */
function glide() {
  gliding = tour.auto = true
  lock(true)
  pin()
  const left = 1 - tour.p
  gsap.to(tour, {
    p: 1,
    duration: reducedMotion() ? 0 : Math.max(1.2, left * 6.5),
    ease: 'sine.out',
    onUpdate: wake,
    onComplete: () => {
      tour.auto = false
      tour.goal = 1
      wake()
      // A short hold, so the end of the flick dies here and not in the menu.
      gsap.delayedCall(reducedMotion() ? 0 : 0.45, () => {
        gliding = false
        if (useBuild.getState().mode === 'tour') lock(false)
      })
    },
  })
}
const range = () => (track ? track.offsetHeight - (track.firstElementChild as HTMLElement).offsetHeight : 1)
const lock = (on: boolean) => document.documentElement.classList.toggle('locked', on)
const pin = () => track && scrollTo({ top: track.offsetTop + range(), behavior: 'instant' })
export const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })

let settling: gsap.core.Tween | null = null
export const mod = (n: number) => ((n % DISHES.length) + DISHES.length) % DISHES.length
export function grabSlide() {
  markSwiped()
  settling?.kill()
  gsap.killTweensOf(tour, 'turn')
  return tour.slide
}
/** Lets go: the nearest mlewi (or the next one, after a flick) rolls into place. */
export function settleSlide(target: number) {
  settling?.kill()
  const far = Math.abs(target - tour.slide)
  if (mod(target) !== useBuild.getState().dish) markSwiped()
  useBuild.getState().setDish(mod(target))
  if (far > 0.02) sound.swap()
  settling = gsap.to(tour, { slide: target, duration: reducedMotion() ? 0 : 0.5, ease: 'power3.out', onUpdate: wake, onComplete: wake })
}
export const nudge = (by: number) => settleSlide(Math.round(tour.slide) + by)

export function arrive() {
  // The line-up only on the first visit of this page, at the top, with motion allowed.
  const lineUp = !reducedMotion() && tour.p < 0.01 && scrollY < 40
  let wait = 0
  if (lineUp) {
    tour.enter = 0
    tour.intro = 1
    tour.drop = 0
    wait = 2.3
    gsap.timeline({ onUpdate: wake, onComplete: wake })
      .to(tour, { drop: 1, duration: 1.05, ease: 'none' })
      .to(tour, { intro: 0, duration: 0.8, ease: 'power3.inOut' }, '+=0.45')
  } else gsap.to(tour, { enter: 0, duration: reducedMotion() ? 0 : 0.8, ease: 'power3.out', onUpdate: wake, onComplete: wake })
  if (!reducedMotion()) gsap.to(tour, { peek: 1, delay: 1.9 + wait, duration: 0.45, ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 0.12, onUpdate: wake, onComplete: wake })
  if (swiped()) document.documentElement.classList.add('swiped')
  else teaseLater(4.4 + wait)
}

/* The other mlewis are a swipe away, and nobody guesses it. Until the first swipe the mlewi shows it:
   it slides part of the way to the next one, the next colour and name peek in, and it springs back. */
const SWIPED = 'dawra-swiped'
let teases = 0
let tease: gsap.core.Animation | null = null
const swiped = () => {
  try {
    return localStorage.getItem(SWIPED) === '1'
  } catch {
    return false
  }
}
function markSwiped() {
  tease?.kill()
  tease = null
  if (document.documentElement.classList.contains('swiped')) return
  document.documentElement.classList.add('swiped')
  try {
    localStorage.setItem(SWIPED, '1')
  } catch {
    /* private mode: it only comes back on the next visit */
  }
}
function teaseLater(delay: number) {
  if (reducedMotion() || teases >= 3) return
  tease = gsap.delayedCall(delay, () => {
    // Only on the opening, standing still, nobody touching it.
    const busy = tour.p > 0.01 || useBuild.getState().mode !== 'tour' || settling?.isActive() || Math.abs(tour.slide - Math.round(tour.slide)) > 0.01
    if (busy) return teaseLater(2.5)
    teases++
    const home = Math.round(tour.slide)
    tease = gsap
      .timeline({ onUpdate: wake, onComplete: () => (wake(), teaseLater(7)) })
      .to(tour, { slide: home + 0.26, duration: 0.6, ease: 'power2.inOut' })
      .to(tour, { slide: home, duration: 0.75, ease: 'back.out(1.6)' }, '+=0.25')
  })
}
/** Anything the visitor does makes the hint unnecessary. */
export const noPeek = () => {
  gsap.killTweensOf(tour, 'peek')
  tour.peek = 0
}
/** A tap on the mlewi: one turn on the spot. */
export function spinHero() {
  if (reducedMotion()) return
  gsap.killTweensOf(tour, 'turn')
  tour.turn %= 1
  gsap.to(tour, { turn: 1, duration: 0.7, ease: 'power2.out', onUpdate: wake, onComplete: () => void (tour.turn = 0) })
}
/** Ajouter: it goes into the basket, a fresh one rolls in. The order itself is counted at once. */
export function orderDish() {
  const s = useBuild.getState()
  const d = DISHES[s.dish]
  s.order(d.name, d.price)
  sound.done()
  if (reducedMotion()) return
  gsap.killTweensOf(tour, 'fly,enter')
  tour.fly = tour.enter = 0
  gsap
    .timeline({ onUpdate: wake })
    .to(tour, { fly: 1, duration: 0.45, ease: 'power2.in' })
    .set(tour, { fly: 0, enter: 1 })
    .to(tour, { enter: 0, duration: 0.6, ease: 'power3.out' })
}

/** From the scroll to the builder. With `recipe`, the mlewi in front is opened and stays filled. */
export function startBuild(recipe?: string[] | 'this', first?: string) {
  const s = useBuild.getState()
  if (s.mode === 'build' || tour.auto) return
  lock(true)
  if (recipe === 'this') {
    // Fast unmaking up to the open, filled bread. From there it IS the builder.
    tour.auto = true
    const enter = () => {
      tour.auto = false
      pin()
      // Without motion no frame was drawn on the way: open the bread here.
      applyTour()
      useBuild.getState().build(useBuild.getState().tourParts)
    }
    gsap.to(tour, { p: 0.5, duration: reducedMotion() ? 0 : 1.5, ease: 'power1.inOut', onUpdate: wake, onComplete: enter })
    return
  }
  pin()
  tour.p = tour.goal = 1
  applyTour()
  wake()
  s.build()
  if (recipe) useBuild.getState().fill(recipe)
  if (first) return useBuild.getState().add(first)
}
/** Back to the page. What is on the bread stays there. */
export function leaveBuild(then?: string) {
  const s = useBuild.getState()
  if (s.mode !== 'build') return
  if (s.phase === 'cut') reopen()
  if (s.phase === 'packed') again(false)
  const still = s.phase === 'fill' || reducedMotion()
  gsap.delayedCall(still ? 0 : then ? 0.1 : 1.85, () => {
    tour.p = tour.goal = 1
    useBuild.getState().leave()
    lock(false)
    wake()
    if (then) goTo(then)
  })
}
