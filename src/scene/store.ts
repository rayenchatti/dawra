import { create } from 'zustand'
import { DISHES } from '../content/dishes'
import { BREAD_PRICE, MAX_PARTS, MAX_SAME, itemById, type Item } from './items'

/** State is the truth. Positions, price and the order are calculated from it. */
export type Part = { uid: number; itemId: string; leaving?: boolean; wait?: number; still?: boolean }
/** fill: tapping. rolling: the bread is moving. cooking: on the hot plate. cut: open halves. packed: in the basket. */
export type Phase = 'fill' | 'rolling' | 'cooking' | 'cut' | 'packed'
/** itemIds only for a mlewi the visitor rolled. */
export type Line = { name: string; itemIds?: string[]; price: number }

type State = {
  parts: Part[]
  phase: Phase
  message: string
  /** tour: the page scrolls. build: full screen, the visitor makes one. */
  mode: 'tour' | 'build'
  spot: 'top' | 'way' | 'end'
  dish: number
  /** The ingredients of the mlewi in front, unmade by the scroll. */
  tourParts: Part[]
  setDish: (i: number) => void
  build: (parts?: Part[]) => void
  leave: () => void
  order: (name: string, price: number) => void
  unorder: (i: number) => void
  /** The order is placed: the basket starts empty again. */
  clear: () => void
  basket: Line[]
  /** Counts refusals because the bread is full, so the bread can react. */
  overfull: number
  add: (itemId: string) => boolean
  undo: () => void
  remove: (uid: number) => void
  drop: (uid: number) => void
  fill: (itemIds: string[]) => void
  setPhase: (p: Phase) => void
  say: (m: string) => void
  pack: () => void
  restart: (same: boolean) => void
  /** Several at once. count: how many. at: the one on the table. batch: what is in each, null while not made;
   *  the one on the table lives in parts. cooked: already browned, so it stays brown while another one cooks. */
  count: number
  at: number
  batch: (string[] | null)[]
  cooked: boolean[]
  /** The order last packed, for "Le même". */
  last: string[][]
  setCount: (n: number) => void
  /** The one on the table goes to the hot plate, an empty bread comes for the next. */
  send: () => void
  /** Back to the table: mlewi k, to change it. */
  change: (k: number) => void
  cookAll: () => void
}

export const MAX_COUNT = 6
type Many = { count: number; at: number; batch: (string[] | null)[]; parts: Part[] }
/** The next mlewi still to make, or -1. */
export const freeSlot = (s: Many) => s.batch.findIndex((b, i) => i < s.count && i !== s.at && !b)
/** Every mlewi of the order, the one on the table included. */
export const allIds = (s: Many) => s.batch.slice(0, s.count).map((b, i) => (i === s.at ? present(s.parts).map((p) => p.itemId) : (b ?? [])))
/** How many wait on the hot plate. */
export const waitingCount = (s: Many) => s.batch.filter((b, i) => i < s.count && i !== s.at && b).length
const fresh = (count: number) => ({ count, at: 0, batch: Array<string[] | null>(count).fill(null), cooked: Array<boolean>(count).fill(false) })

let nextUid = 1
export const present = (parts: Part[]) => parts.filter((p) => !p.leaving)

/** The single place for rules. Used by the 3D scene and by the plain buttons. */
export function refusal(parts: Part[], item: Item): { text: string; full?: boolean } | null {
  const here = present(parts)
  if (here.length >= MAX_PARTS) return { text: 'Ça ferme plus, khouya !', full: true }
  if (here.filter((p) => p.itemId === item.id).length >= MAX_SAME) return { text: `${item.name} : ${MAX_SAME} maximum.` }
  return null
}
export const priceOf = (ids: string[]) => ids.reduce((sum, id) => sum + itemById(id).price, BREAD_PRICE)
export const total = (parts: Part[]) => priceOf(present(parts).map((p) => p.itemId))

/** What the kitchen reads: in the order it was built, repeats counted. */
export function order(ids: string[]) {
  const lines = new Map<string, number>()
  for (const id of ids) lines.set(id, (lines.get(id) ?? 0) + 1)
  return [...lines].map(([id, qty]) => ({ id, name: itemById(id).name, qty }))
}

const laid = (ids: string[]): Part[] => ids.map((itemId) => ({ uid: nextUid++, itemId, still: true }))

export const useBuild = create<State>((set, get) => ({
  parts: [],
  phase: 'fill',
  message: '',
  mode: 'tour',
  spot: 'top',
  dish: 0,
  tourParts: laid(DISHES[0].parts),
  setDish: (dish) => set((s) => (s.dish === dish ? s : { dish, tourParts: laid(DISHES[dish].parts) })),
  build: (parts) => set((s) => ({ mode: 'build', phase: 'fill', message: '', parts: parts ?? s.parts, tourParts: laid(DISHES[s.dish].parts), ...(parts ? fresh(1) : {}) })),
  leave: () => set((s) => ({ mode: 'tour', phase: 'fill', message: '', parts: present(s.parts).map((p) => ({ ...p, still: true })) })),
  order: (name, price) => set((s) => ({ basket: [...s.basket, { name, price }] })),
  unorder: (i) => set((s) => ({ basket: s.basket.filter((_, k) => k !== i) })),
  clear: () => set({ basket: [] }),
  basket: [],
  overfull: 0,
  add: (itemId) => {
    if (get().phase !== 'fill') return false
    const item = itemById(itemId)
    const no = refusal(get().parts, item)
    if (no) {
      set((s) => ({ message: no.text, overfull: s.overfull + (no.full ? 1 : 0) }))
      return false
    }
    set((s) => ({ parts: [...s.parts, { uid: nextUid++, itemId }], message: item.name }))
    return true
  },
  undo: () => {
    const last = present(get().parts).at(-1)
    if (last) get().remove(last.uid)
  },
  remove: (uid) =>
    set((s) => {
      const part = s.parts.find((p) => p.uid === uid)
      if (!part || part.leaving || s.phase !== 'fill') return s
      return { parts: s.parts.map((p) => (p.uid === uid ? { ...p, leaving: true } : p)), message: `Sans ${itemById(part.itemId).name.toLowerCase()}` }
    }),
  drop: (uid) => set((s) => ({ parts: s.parts.filter((p) => p.uid !== uid) })),
  fill: (itemIds) =>
    set((s) => ({
      parts: [...s.parts.map((p) => ({ ...p, leaving: true })), ...itemIds.map((itemId, i) => ({ uid: nextUid++, itemId, wait: i * 0.28 }))],
      phase: 'fill',
      message: '',
    })),
  setPhase: (phase) => set({ phase, message: '' }),
  say: (message) => set({ message }),
  pack: () =>
    set((s) => {
      if (s.phase !== 'cut') return s
      const all = allIds(s)
      const lines = all.map((itemIds, i) => ({ name: s.count > 1 ? `Roulé par toi, ${i + 1} sur ${s.count}` : 'Roulé par toi', itemIds, price: priceOf(itemIds) }))
      return { phase: 'packed', basket: [...s.basket, ...lines], last: all, message: '' }
    }),
  restart: (same) => {
    const { last, count } = get()
    set({ parts: [], phase: 'fill', message: '', ...fresh(count) })
    if (!same) return
    // The same order again: the first on the table, the others already made and waiting.
    set({ batch: [null, ...last.slice(1, count)] })
    get().fill(last[0] ?? [])
  },
  ...fresh(1),
  last: [],
  setCount: (n) => set((s) => (waitingCount(s) || s.phase !== 'fill' ? s : fresh(Math.min(MAX_COUNT, Math.max(1, n))))),
  send: () =>
    set((s) => {
      const batch = [...s.batch]
      batch[s.at] = present(s.parts).map((p) => p.itemId)
      const at = freeSlot({ ...s, batch })
      return at < 0 ? s : { batch, at, parts: [], message: '' }
    }),
  change: (k) =>
    set((s) => {
      if (k === s.at || !s.batch[k]) return s
      const batch = [...s.batch]
      batch[s.at] = present(s.parts).map((p) => p.itemId)
      const parts = laid(batch[k]!)
      batch[k] = null
      return { batch, at: k, parts, cooked: s.cooked.map((c, i) => (i === k ? false : c)) }
    }),
  cookAll: () => set((s) => ({ cooked: s.cooked.map(() => true) })),
}))
