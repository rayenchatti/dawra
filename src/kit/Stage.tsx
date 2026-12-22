import { useEffect, type ReactNode } from 'react'
import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { NeutralToneMapping, Vector3 } from 'three'
import { TIERS, useQuality } from './quality'
import { probing } from './support'

/** Keeps drawing while something moves, and steps quality down if those frames stay slow. */
function Watch() {
  const stepDown = useQuality((s) => s.stepDown)
  const tier = useQuality((s) => s.tier)
  useEffect(() => {
    samples.length = 0
    tooSlow = false
    quietUntil = performance.now() + 1500 // first frames compile shaders
  }, [tier])
  useFrame((_, delta) => {
    // Frames are drawn on demand, so a gap only counts as slow if something was moving across it.
    const counts = wasMoving && performance.now() > quietUntil && !document.hidden
    wasMoving = gsap.globalTimeline.getChildren(true, true, false).some((t) => t.isActive())
    // Asked from inside a frame, this keeps frames back to back. Tweens alone would give every other frame.
    if (wasMoving) invalidate()
    // Changing quality rebuilds every surface, which is a visible stutter. Wait until everything is still.
    if (tooSlow && !wasMoving) {
      tooSlow = false
      stepDown()
      return
    }
    if (!counts) return
    samples.push(delta)
    if (samples.length < 60) return
    const median = [...samples].sort((a, b) => a - b)[30]
    samples.length = 0
    if (median > 1 / 40 && tier !== 'low') {
      tooSlow = true
      invalidate()
    }
  })
  return null
}
const samples: number[] = []
let wasMoving = false
let tooSlow = false
let quietUntil = 0

/** Test hooks, only with ?probe in the address. Used by `npm run check`. */
function Probe() {
  const { gl, camera, scene, size } = useThree()
  useEffect(() => {
    if (!probing) return
    const ext = gl.getContext().getExtension('WEBGL_debug_renderer_info')
    const api = {
      /** Frames really drawn so far. */
      drawn: () => gl.info.render.frame,
      tier: () => useQuality.getState().tier,
      gpu: ext ? String(gl.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown',
      info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, textures: gl.info.memory.textures }),
      /** Screen position of an object by name, so tests can tap it for real. */
      where: (name: string) => {
        const o = scene.getObjectByName(name)
        if (!o) return null
        const v = o.getWorldPosition(new Vector3()).project(camera)
        const r = gl.domElement.getBoundingClientRect()
        return { x: r.left + ((v.x + 1) / 2) * size.width, y: r.top + ((1 - v.y) / 2) * size.height }
      },
      run: (ms: number) =>
        new Promise<{ fps: number; p95: number }>((done) => {
          const times: number[] = []
          const start = performance.now()
          const drawn = gl.info.render.frame
          let last = start
          const tick = (t: number) => {
            invalidate(undefined, 2)
            times.push(t - last)
            last = t
            if (t - start < ms) requestAnimationFrame(tick)
            else {
              const s = times.slice(3).sort((a, b) => a - b)
              const mean = s.reduce((a, b) => a + b, 0) / s.length
              done({ fps: Math.min(Math.round(1000 / mean), Math.round(((gl.info.render.frame - drawn) * 1000) / (t - start))), p95: +s[Math.floor(s.length * 0.95)].toFixed(1) })
            }
          }
          requestAnimationFrame(tick)
        }),
    }
    ;(window as unknown as { __stage: typeof api }).__stage = api
  }, [gl, camera, scene, size])
  return null
}

export function Stage({ children, onReady, onLost }: { children: ReactNode; onReady: () => void; onLost: () => void }) {
  const { dpr } = TIERS[useQuality((s) => s.tier)]
  return (
    <Canvas
      aria-hidden="true"
      shadows="soft"
      frameloop="demand"
      dpr={[1, dpr]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          // Closing the 3D view on purpose also ends here. Only a canvas still on the page is a failure.
          if (gl.domElement.isConnected) onLost()
        })
        onReady()
      }}
    >
      <Watch />
      <Probe />
      {children}
    </Canvas>
  )
}
