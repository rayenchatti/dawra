import { invalidate } from '@react-three/fiber'
import gsap from 'gsap'
import { sound } from '../kit/sound'
import { reducedMotion } from '../kit/support'
import { freeSlot, present, useBuild, waitingCount } from './store'

/** The bread is a flat sheet, W wide and D deep, rolled from the front edge by a formula. */
export const W = 2.6
export const D = 2.4
export const THICK = 0.032
const PITCH = 0.045
/** Front edge of the sheet, in scene units. */
export const FRONT = 0.2

/** Everything that moves and is not React state. `v` goes up at every change, so meshes know when to update. */
export const rig = { S: 0, core: 0.17, cut: 0, pack: 0, squash: 0, plate: 0, move: 0, lift: 0, spin: 0, under: 0, over: 0, stand: 0, send: 0, come: 0, from: 0, v: 0 }
/** plate: hot plate in view. move: mlewi on it. lift, spin: the hop and the flip. under, over: how brown each side is.
 *  stand: the two halves leave the table and stand in front of their own colour, like the ones in the opening.
 *  send: the rolled one slides away to the hot plate (1), the next bread comes in from the other side (-1 to 0).
 *  come: a waiting one comes from its place on the plate (`from` units behind) to the front, to be changed. */
const RAW = { plate: 0, move: 0, lift: 0, spin: 0, under: 0, over: 0 }
const touch = () => {
  rig.v++
  invalidate()
}
export const setCore = (n: number) => {
  rig.core = 0.15 + 0.013 * n
  touch()
}
export const outerRadius = (S = rig.S) => Math.sqrt(rig.core ** 2 + (S * PITCH) / Math.PI)

/** Where the point at distance `s` from the front edge is now, lifted `h` from the sheet. Returns the angle too. */
export function curve(s: number, h: number, out: { z: number; y: number; a: number; r: number }) {
  const S = rig.S
  if (s >= S) {
    out.z = FRONT - s
    out.y = h
    out.a = 0
    out.r = Infinity
    return out
  }
  const R = outerRadius()
  const r = Math.sqrt(Math.max(1e-4, R * R - ((S - s) * PITCH) / Math.PI))
  const a = ((2 * Math.PI) / PITCH) * (R - r)
  const k = Math.max(0.02, r - h)
  out.z = FRONT - S + k * Math.sin(a)
  out.y = R - k * Math.cos(a)
  out.a = a
  out.r = r
  return out
}

let running: gsap.core.Animation | null = null
/** Skipping jumps over every step at once, so their sounds must not all play together. */
let quiet = false
const play = (f: () => void) => () => void (quiet || reducedMotion() || f())
/** Without motion every step takes a thousandth of its time. Not zero: steps of no length inside a timeline are sometimes left out. */
const pace = () => (reducedMotion() ? 0.001 : 1)
const stop = () => {
  running?.kill()
  running = null
}
const busy = () => useBuild.getState().phase !== 'fill'

/** Follows the finger. `pull` is the distance dragged upwards, in scene units. */
export function dragRoll(pull: number) {
  if (busy() || !present(useBuild.getState().parts).length) return
  stop()
  // The first centimetres resist a little, like real dough.
  rig.S = Math.min(D, Math.max(0, pull) ** 1.15)
  touch()
}
export function releaseRoll() {
  if (busy()) return
  if (rig.S > D * 0.45) return rollUp()
  stop()
  running = gsap.to(rig, { S: 0, duration: reducedMotion() ? 0 : 0.35, ease: 'power2.out', onUpdate: touch })
}

export function rollUp() {
  const { parts, setPhase, say } = useBuild.getState()
  if (busy()) return
  if (!present(parts).length) {
    say('Il est vide !')
    sound.refuse()
    return
  }
  stop()
  const state = useBuild.getState()
  // More to make: this one goes to the plate and the next bread comes. All made: they cook together.
  const more = state.count > 1 && freeSlot(state) >= 0
  const many = !more && waitingCount(state) > 0
  setPhase('rolling')
  const slow = pace()
  const left = 1 - rig.S / D
  if (!reducedMotion()) sound.roll(1.2 * left)
  const roll = gsap
    .timeline({ onUpdate: touch })
    .to(rig, { S: D, duration: Math.max(0.25, 1.2 * left) * slow, ease: rig.S > 0.1 ? 'power2.out' : 'power2.inOut' })
    .to(rig, { squash: 1, duration: 0.11 * slow, ease: 'power2.out', onStart: play(() => sound.land(0.8)) })
    .to(rig, { squash: 0, duration: 0.3 * slow, ease: 'back.out(3)' })
  running = roll
  if (more) {
    roll
      .to(rig, { send: 1, duration: 0.5 * slow, ease: 'power2.in' }, `+=${0.1 * slow}`)
      .call(() => {
        useBuild.getState().send()
        Object.assign(rig, { S: 0, squash: 0, send: -1 })
        touch()
      })
      .to(rig, { send: 0, duration: 0.55 * slow, ease: 'power2.out' })
      .call(() => setPhase('fill'))
    return
  }
  if (many) {
    // The others ride in on the plate. Everything cooks there and is cut there.
    roll
      .call(() => setPhase('cooking'))
      .to(rig, { plate: 1, duration: 0.7 * slow, ease: 'power2.out' }, '<')
      .add(hop({ move: 1 }, 0.4 * slow))
      .call(play(() => sound.fry(1.15)))
      .to(rig, { under: 1, duration: 1.0 * slow, ease: 'power1.in' })
      .add(hop({ spin: Math.PI }, 0.44 * slow))
      .call(play(() => sound.fry(1.0)))
      .to(rig, { over: 1, duration: 0.85 * slow, ease: 'power1.in' })
      .add(hop({ spin: 2 * Math.PI }, 0.46 * slow))
      .set(rig, { spin: 0 })
      .call(play(sound.cut), undefined, `+=${0.2 * slow}`)
      .to(rig, { cut: 1, duration: 0.95 * slow, ease: 'none' })
      .call(() => {
        touch()
        useBuild.getState().cookAll()
        setPhase('cut')
      }, undefined, `+=${0.25 * slow}`)
      .to(rig, { stand: 1, duration: 1.0 * slow, ease: 'power2.inOut' })
      .to(rig, { plate: 0, duration: 0.6 * slow, ease: 'power2.in' }, '<0.2')
    return
  }
  roll
    // The hot plate: hop on, brown underneath, flip, brown the other side, hop back.
    .call(() => setPhase('cooking'))
    .to(rig, { plate: 1, duration: 0.5 * slow, ease: 'power2.out' }, '<')
    .add(hop({ move: 1 }, 0.4 * slow))
    .call(play(() => sound.fry(1.15)))
    .to(rig, { under: 1, duration: 1.0 * slow, ease: 'power1.in' })
    .add(hop({ spin: Math.PI }, 0.44 * slow))
    .call(play(() => sound.fry(1.0)))
    .to(rig, { over: 1, duration: 0.85 * slow, ease: 'power1.in' })
    .add(hop({ move: 0, spin: 0 }, 0.46 * slow))
    .to(rig, { plate: 0, duration: 0.5 * slow, ease: 'power2.in' }, '<0.1')
    .call(play(sound.cut), undefined, `+=${0.2 * slow}`)
    .to(rig, { cut: 1, duration: 0.95 * slow, ease: 'none' })
    .call(() => {
      touch()
      setPhase('cut')
    }, undefined, `+=${0.25 * slow}`)
    .to(rig, { stand: 1, duration: 1.0 * slow, ease: 'power2.inOut' })
}
/** A small jump while something else changes, with a landing. */
function hop(to: gsap.TweenVars, time: number) {
  return gsap
    .timeline()
    .to(rig, { ...to, duration: time, ease: 'power1.inOut' }, 0)
    .to(rig, { lift: 0.42, duration: time / 2, ease: 'power2.out' }, 0)
    .to(rig, { lift: 0, duration: time / 2, ease: 'power2.in' }, time / 2)
    .call(play(() => sound.land(0.6)))
    .to(rig, { squash: 0.7, duration: Math.min(0.07, time), ease: 'power2.out' })
    .to(rig, { squash: 0, duration: Math.min(0.16, time), ease: 'power2.out' })
}
/** A tap while it rolls or cooks goes straight to the result. */
export function skip() {
  if (!['rolling', 'cooking'].includes(useBuild.getState().phase)) return
  quiet = true
  sound.hush()
  running?.progress(1)
  quiet = false
}

/** Place of a waiting mlewi on the plate, counted from the front one. */
export const SPACE = 0.88
/** With several: mlewi k goes back to the table, the others wait on the plate. */
export function change(k: number) {
  const s = useBuild.getState()
  if (s.phase !== 'cut' || s.count < 2) return
  stop()
  const slow = pace()
  // How far behind the front one it waits now.
  const rank = s.batch.filter((b, i) => b && i !== s.at && i < k).length
  s.setPhase('rolling')
  running = gsap
    .timeline({ onUpdate: touch })
    .to(rig, { stand: 0, duration: 0.6 * rig.stand * slow, ease: 'power2.inOut' })
    .to(rig, { plate: 1, duration: 0.5 * slow, ease: 'power2.out' }, '<')
    .to(rig, { cut: 0, duration: 0.35 * slow, ease: 'power2.inOut' })
    .call(() => {
      if (k !== s.at) {
        useBuild.getState().change(k)
        Object.assign(rig, { come: 1, from: SPACE * (rank + 1) })
      }
      touch()
    })
    .add(hop({ come: 0 }, 0.5 * slow))
    .add(hop({ move: 0 }, 0.46 * slow))
    .to(rig, { plate: 0, duration: 0.5 * slow, ease: 'power2.in' }, '<0.1')
    .to(rig, { under: 0, over: 0, duration: 0.3 * slow, ease: 'none' })
    .to(rig, { S: 0, duration: 0.6 * slow, ease: 'power2.inOut' })
    .call(() => {
      touch()
      useBuild.getState().setPhase('fill')
    })
}

export function reopen() {
  const s = useBuild.getState()
  if (s.phase !== 'cut') return
  if (s.count > 1) return change(s.at)
  stop()
  const slow = pace()
  useBuild.getState().setPhase('rolling')
  running = gsap
    .timeline({ onUpdate: touch })
    .to(rig, { stand: 0, duration: 0.6 * rig.stand * slow, ease: 'power2.inOut' })
    .to(rig, { cut: 0, duration: 0.35 * slow, ease: 'power2.inOut' })
    .to(rig, { under: 0, over: 0, duration: 0.3 * slow, ease: 'none' })
    .to(rig, { S: 0, duration: 0.6 * slow, ease: 'power2.inOut' })
    .call(() => {
      touch()
      useBuild.getState().setPhase('fill')
    })
}

export function packUp() {
  if (useBuild.getState().phase !== 'cut') return
  useBuild.getState().pack()
  sound.done()
  stop()
  running = gsap.to(rig, { pack: 1, stand: 1, duration: reducedMotion() ? 0 : 0.6, ease: 'power2.in', onUpdate: touch })
}
export function again(same: boolean) {
  stop()
  Object.assign(rig, { S: 0, cut: 0, pack: 0, squash: 0, send: 0, come: 0, ...RAW })
  touch()
  // The colour lifts, and there is the empty table again.
  running = gsap.to(rig, { stand: 0, duration: reducedMotion() ? 0 : 0.55, ease: 'power2.inOut', onUpdate: touch })
  useBuild.getState().restart(same)
}
/** Too full: the edge tries to close and falls open again. */
export function failToClose() {
  if (reducedMotion() || busy()) return
  stop()
  running = gsap.timeline({ onUpdate: touch }).to(rig, { S: 0.62, duration: 0.28, ease: 'power2.out' }).to(rig, { S: 0, duration: 0.5, ease: 'bounce.out' })
}
