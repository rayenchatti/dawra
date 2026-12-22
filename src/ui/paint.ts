import { Vector3, type PerspectiveCamera } from 'three'
import { DISHES } from '../content/dishes'
import { useBuild } from '../scene/store'
import { rig } from '../scene/rig'
import { beat, clothUp, mod, seg, tour } from '../scene/tour'

/** Where the names of the rising ingredients hang, set by the scene. */
export const names: { at: [number, number, number] }[] = []
const v = new Vector3()
/** The colour behind the visitor's own mlewi. */
const OWN = DISHES[0].color
const $ = (id: string) => document.getElementById(id)
const fade = (id: string, o: number, y = 0) => {
  const el = $(id)
  if (!el) return
  el.style.opacity = String(o)
  el.style.visibility = o > 0.01 ? 'visible' : 'hidden'
  el.style.transform = `translateY(${y}px)`
}

/** Moves the page text with the same numbers as the 3D, so the two can never drift apart. */
export function paint(camera: PerspectiveCamera, size: { width: number; height: number }) {
  const { p } = tour
  const building = useBuild.getState().mode === 'build'
  const slide = tour.slide
  const base = Math.floor(slide)
  const part = slide - base
  const cloth = clothUp()
  const root0 = document.documentElement

  const c = $('cloth')
  if (c) {
    c.style.visibility = cloth < 1 ? '' : 'hidden'
    c.style.transform = `translateY(${-Math.max(cloth, tour.peek * 0.065) * 100}%)`
    const a = $('world-a')!
    const b = $('world-b')!
    a.style.background = building ? OWN : DISHES[mod(base)].color
    b.style.background = DISHES[mod(base + 1)].color
    const x = 100 - part * 118
    b.style.clipPath = `polygon(${x + 18}% 0, 101% 0, 101% 101%, ${x}% 101%)`
    b.style.visibility = part && !building ? '' : 'hidden'
    const left = 1 - seg(p, 0.012, 0.04)
    // The first moment: one word for the four of them, then the dish's own word takes over.
    const all = $('word-all')
    if (all) {
      all.style.visibility = tour.intro > 0.01 && !building ? 'inherit' : 'hidden'
      all.style.opacity = String(seg(tour.intro, 0.35, 0.9))
    }
    root0.classList.toggle('intro', tour.intro > 0.5)
    DISHES.forEach((d, i) => {
      const off = [0, 1].map((k) => base + k - slide).find((_, k) => mod(base + k) === i)
      const w = $(`word-${d.id}`)!
      w.style.visibility = off === undefined || building ? 'hidden' : 'inherit'
      w.style.opacity = String(left * (1 - seg(tour.intro, 0.1, 0.65)))
      if (off !== undefined) w.style.transform = `translate(${off * 106}%, ${cloth ? 0 : tour.peek * 0.065 * 1.09 * size.height}px)`
    })
  }
  const world = DISHES[building ? 0 : mod(Math.round(slide))]
  const root = document.documentElement
  const onCloth = cloth < (building ? 0.5 : 0.9)
  const onSteel = building && rig.plate > 0.55
  root.style.setProperty('--on', onCloth ? world.ink : onSteel ? '#fff1de' : '#2b1710')
  root.style.setProperty('--under', onCloth ? world.button : onSteel ? '#2b1710' : '#fff1de')

  const show = (a: number, b: number, c: number, d: number) => (building ? 0 : seg(p, a, b) * (1 - seg(p, c, d)))
  fade('say-undo', show(0.1, 0.135, 0.22, 0.26), 24 * (1 - seg(p, 0.1, 0.135)))
  fade('say-nothing', show(0.3, 0.35, 0.48, 0.53), 24 * (1 - seg(p, 0.3, 0.35)))
  fade('say-yours', show(0.94, 0.97, 2, 3))
  const tags = $('tags')
  if (tags) tags.style.opacity = String(building ? 1 : seg(p, 0.9, 0.95))

  names.forEach((n, k) => {
    const el = $(`name-${k}`)
    if (!el) return
    const o = building ? 0 : seg(beat.rise(p, k, names.length), 0.55, 1) * (1 - seg(p, 0.79, 0.82))
    el.style.opacity = String(o)
    el.style.visibility = o > 0.01 ? 'visible' : 'hidden'
    if (o <= 0.01) return
    v.set(...n.at).project(camera)
    el.style.left = `${((v.x + 1) / 2) * size.width}px`
    el.style.top = `${((1 - v.y) / 2) * size.height}px`
  })
  const yours = $('say-yours')
  if (yours && p > 0.9) {
    v.set(0, 0, -1).project(camera)
    yours.style.top = `${((1 - v.y) / 2) * size.height}px`
  }
}
