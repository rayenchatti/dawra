/** The twelve ingredients, the four sauces first. Prices are invented for the demo. How they look comes from public/models, see models.ts. */
export type Kind = 'smear' | 'paste' | 'drizzle' | 'omelette' | 'bits'
export type Item = {
  id: string
  name: string
  price: number
  kind: Kind
  /** For kind "bits": how many pieces, how long one is, and how they arrive. Times in seconds.
   *  turn: how far a piece may lie away from straight across, 0 for any direction. */
  bit?: { n: number; len: number; stagger: number; bounce: number; slide: number; spin: number; turn: number }
  noise: 'wet' | 'slap' | 'crisp' | 'soft'
}

export const CURRENCY = 'DT'
export const BREAD_PRICE = 2.5
export const MAX_PARTS = 8
export const MAX_SAME = 2

export const ITEMS: Item[] = [
  { id: 'harissa', name: 'Harissa', price: 0.5, kind: 'smear', noise: 'wet' },
  { id: 'mechouia', name: 'Mechouia', price: 1, kind: 'paste', noise: 'wet' },
  { id: 'mayo', name: 'Mayonnaise', price: 0.5, kind: 'drizzle', noise: 'wet' },
  { id: 'algerienne', name: 'Algérienne', price: 0.5, kind: 'drizzle', noise: 'wet' },
  { id: 'thon', name: 'Thon', price: 2.5, kind: 'bits', bit: { n: 11, len: 0.25, stagger: 0.028, bounce: 0.03, slide: 0.02, spin: 2, turn: 0 }, noise: 'soft' },
  { id: 'omelette', name: 'Omelette', price: 1.5, kind: 'omelette', noise: 'slap' },
  { id: 'fromage', name: 'Fromage', price: 1.5, kind: 'bits', bit: { n: 9, len: 0.46, stagger: 0.03, bounce: 0.02, slide: 0.03, spin: 2, turn: 0 }, noise: 'soft' },
  { id: 'escalope', name: 'Escalope', price: 3.5, kind: 'bits', bit: { n: 7, len: 0.4, stagger: 0.045, bounce: 0.04, slide: 0.03, spin: 1, turn: 1.1 }, noise: 'soft' },
  { id: 'chawarma', name: 'Chawarma', price: 3.5, kind: 'bits', bit: { n: 11, len: 0.4, stagger: 0.028, bounce: 0.03, slide: 0.03, spin: 2, turn: 0 }, noise: 'soft' },
  { id: 'salami', name: 'Salami', price: 1.5, kind: 'bits', bit: { n: 6, len: 0.4, stagger: 0.06, bounce: 0.02, slide: 0.05, spin: 5, turn: 0 }, noise: 'slap' },
  { id: 'frites', name: 'Frites', price: 1.5, kind: 'bits', bit: { n: 13, len: 0.46, stagger: 0.02, bounce: 0.12, slide: 0.1, spin: 4, turn: 1.1 }, noise: 'crisp' },
  { id: 'oignons', name: 'Oignons', price: 0.5, kind: 'bits', bit: { n: 8, len: 0.3, stagger: 0.035, bounce: 0.06, slide: 0.06, spin: 5, turn: 0 }, noise: 'crisp' },
]
/** The sauce that colours the inside of the cut. */
export const sauceOf = (ids: string[]) => ['harissa', 'mechouia', 'algerienne', 'mayo'].find((s) => ids.includes(s)) ?? 'omelette'
export const itemById = (id: string) => ITEMS.find((i) => i.id === id)!

/** One tap fills the bread. */
export const RECIPES = [
  { name: 'Thon', parts: ['harissa', 'mechouia', 'thon', 'oignons'] },
  { name: 'Escalope fromage', parts: ['harissa', 'escalope', 'fromage', 'frites'] },
  { name: 'Omelette', parts: ['mechouia', 'omelette', 'fromage', 'oignons'] },
]

/** 9 DT, 4,5 DT */
export const money = (n: number) => `${Number(n.toFixed(2)).toString().replace('.', ',')} ${CURRENCY}`
