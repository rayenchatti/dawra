import { create } from 'zustand'

export type Tier = 'high' | 'mid' | 'low'
export const TIERS: Record<Tier, { dpr: number; shadow: number; envRes: number }> = {
  high: { dpr: 2, shadow: 2048, envRes: 256 },
  mid: { dpr: 1.5, shadow: 1024, envRes: 128 },
  low: { dpr: 1, shadow: 512, envRes: 64 },
}

function firstGuess(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const phone = matchMedia('(pointer: coarse)').matches
  if ((nav.deviceMemory ?? 8) <= 3 || nav.hardwareConcurrency <= 4) return 'low'
  return phone ? 'mid' : 'high'
}

type Q = { tier: Tier; stepDown: () => void }
/** Only ever steps down: going back up makes the picture flicker between two looks. */
export const useQuality = create<Q>((set) => ({
  tier: firstGuess(),
  stepDown: () => set((s) => ({ tier: s.tier === 'high' ? 'mid' : 'low' })),
}))
