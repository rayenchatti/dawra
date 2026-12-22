import { useSyncExternalStore } from 'react'

export const probing = new URLSearchParams(location.search).has('probe')

export function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Same input, same answer: small natural variations that survive a re-render. */
export function seeded(n: number, salt = 0) {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}
