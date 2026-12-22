import { useEffect, useRef, type ReactNode } from 'react'
import { invalidate, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import type { Group } from 'three'

type Props = {
  children: ReactNode
  /** Return false to refuse: the object shakes its head. */
  onTap: () => boolean | void
  /** Size of the invisible finger area: width, height, depth. */
  hit: [number, number, number]
  name?: string
  disabled?: boolean
}

const mouse = matchMedia('(hover: hover)').matches

/** Tap with a finger-sized area, instant press feedback, hover for a mouse only. */
export function Tappable({ children, onTap, hit, name, disabled }: Props) {
  const body = useRef<Group>(null)
  const to = (vars: gsap.TweenVars, target: 'scale' | 'position' = 'scale') =>
    body.current && gsap.to(body.current[target], { duration: 0.12, ease: 'power2.out', overwrite: 'auto', onUpdate: () => invalidate(), ...vars })

  useEffect(() => {
    const b = body.current
    return () => {
      if (b) gsap.killTweensOf([b.scale, b.position])
      document.body.style.cursor = ''
    }
  }, [])

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (disabled || e.delta > 8) return // moved: a drag, not a tap
    if (onTap() === false && body.current) {
      gsap.killTweensOf(body.current.position)
      body.current.position.x = 0
      to({ keyframes: { x: [0, -0.09, 0.08, -0.05, 0.03, 0] }, duration: 0.32, ease: 'none' }, 'position')
    }
  }
  return (
    <group name={name}>
      <group ref={body}>{children}</group>
      <mesh
        visible={false}
        position={[0, hit[1] / 2, 0]}
        onClick={click}
        onPointerDown={(e) => {
          e.stopPropagation()
          if (!disabled) to({ x: 1.07, y: 0.84, z: 1.07 })
        }}
        onPointerUp={() => to({ x: 1, y: 1, z: 1, duration: 0.3, ease: 'back.out(3)' })}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (!mouse || disabled) return
          document.body.style.cursor = 'pointer'
          to({ y: 0.08 }, 'position')
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          to({ x: 1, y: 1, z: 1 })
          if (mouse) to({ y: 0 }, 'position')
        }}
      >
        <boxGeometry args={hit} />
      </mesh>
    </group>
  )
}
