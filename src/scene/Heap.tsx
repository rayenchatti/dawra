import type { Ref } from 'react'
import type { Group } from 'three'
import { food, useFood } from './models'

/** How wide each heap is in its place on the table. */
export const WIDE: Record<string, number> = { harissa: 0.54, mechouia: 0.56, mayo: 0.76, algerienne: 0.76, thon: 0.5, omelette: 0.56, fromage: 0.54, escalope: 0.56, salami: 0.54, frites: 0.54, oignons: 0.54, chawarma: 0.54 }

/** Bottles are long: moved up a little, away from their name. */
export const AWAY: Record<string, number> = { mayo: -0.07, algerienne: -0.07 }

/** The real ingredient as a heap (in its bowl if it has one), standing on y = 0. `inner` is the food without the bowl. */
export function Heap({ id, inner, shadow = true }: { id: string; inner?: Ref<Group>; shadow?: boolean }) {
  useFood()
  const f = food(id)
  const k = f ? WIDE[id] / Math.max(f.size.x, f.size.z) : 1
  return (
    <group scale={k} position-z={AWAY[id] ?? 0} position-y={f ? -f.box.min.y * k : 0} rotation-y={id === 'omelette' ? 1.2 : id === 'escalope' ? 0.5 : 0}>
      <group ref={inner}>{f && <mesh geometry={f.heap} material={f.mat} castShadow={shadow} receiveShadow />}</group>
      {f?.bowl && <mesh geometry={f.bowl} material={f.bowlMat} castShadow={shadow} receiveShadow />}
    </group>
  )
}
