import { Environment, Lightformer } from '@react-three/drei'
import { TIERS, useQuality } from './quality'

/** Ready-made light. One shadow light plus soft panels rendered locally, nothing downloaded. */
export const LIGHTS = {
  studio: { key: '#fff6ea', keyPower: 2.4, pos: [3.5, 6.5, 3], fill: '#e9eefc', fillPower: 0.9, ground: '#d9d4cc' },
  /** Warm kitchen light from the top left, as in the storyboard pictures. */
  kitchen: { key: '#fff6ea', keyPower: 2.7, pos: [-4, 7.2, 4.5], fill: '#ffe9d0', fillPower: 0.9, ground: '#b08c6a' },
  daylight: { key: '#fff1d6', keyPower: 3.2, pos: [-5, 7, 2], fill: '#cfe2ff', fillPower: 1.2, ground: '#dfe3e2' },
  warm: { key: '#ffc98a', keyPower: 2.8, pos: [4, 4.5, 1.5], fill: '#ffe0c2', fillPower: 0.6, ground: '#c9ab8c' },
  evening: { key: '#ffb066', keyPower: 2.6, pos: [2, 5, 3], fill: '#5a6fa8', fillPower: 0.5, ground: '#4a4650' },
} as const
export type LightName = keyof typeof LIGHTS

export function Lights({ name }: { name: LightName }) {
  const l = LIGHTS[name]
  const { shadow, envRes } = TIERS[useQuality((s) => s.tier)]
  return (
    <>
      <directionalLight
        key={shadow}
        castShadow
        name="sun"
        position={l.pos as unknown as [number, number, number]}
        intensity={l.keyPower}
        color={l.key}
        shadow-mapSize={[shadow, shadow]}
        shadow-radius={3}
        shadow-normalBias={0.045}
        shadow-camera-left={-4.6}
        shadow-camera-right={4.6}
        shadow-camera-top={4.6}
        shadow-camera-bottom={-4.6}
      />
      <hemisphereLight args={[l.fill, l.ground, l.fillPower * 0.9]} />
      <directionalLight position={[6, 5, -8]} intensity={1.2} color="#ffd9ae" />
      <Environment resolution={envRes} frames={1} environmentIntensity={0.85}>
        <Lightformer form="rect" intensity={2.2} color={l.key} scale={[7, 4, 1]} position={[2, 6, 4]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={l.fillPower} color={l.fill} scale={[5, 6, 1]} position={[-7, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={l.fillPower * 0.8} color={l.fill} scale={[8, 3, 1]} position={[0, 3, -7]} target={[0, 0, 0]} />
      </Environment>
    </>
  )
}
