/** Small synthesised sounds, so no audio files or licences are needed. Silent until the first tap. */
import { probing } from './support'
/** With ?probe, every sound is written down with its time, so a video can be given the same sounds. */
const heard: unknown[] | null = probing ? ((window as unknown as { __sounds: unknown[] }).__sounds = []) : null
const note = (kind: string, ...args: unknown[]) => heard?.push([kind, performance.now(), ...args])
let ctx: AudioContext | null = null
let hiss: AudioBuffer | null = null
let muted = false
try {
  muted = localStorage.getItem('muted') === '1'
} catch {}

/** Call while loading. Starting audio blocks the page for up to half a second, so never do it on a tap. */
export function prepareSound() {
  try {
    ctx ??= new AudioContext()
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
  } catch {}
}

export const isMuted = () => muted
export function setMuted(v: boolean) {
  muted = v
  try {
    localStorage.setItem('muted', v ? '1' : '0')
  } catch {}
}

function tone(from: number, to: number, time: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
  note('tone', from, to, time, gain, type, delay)
  if (muted) return
  prepareSound()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume()
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + time)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + time)
  osc.connect(g).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + time + 0.02)
}
/** A short burst of filtered noise: wet, crisp or dusty depending on the pitch. */
function noise(time: number, gain: number, pitch: number, q = 0.8, delay = 0, kind: BiquadFilterType = 'bandpass') {
  note('noise', time, gain, pitch, q, delay, kind)
  if (muted) return
  prepareSound()
  if (!ctx || !hiss) return
  if (ctx.state === 'suspended') void ctx.resume()
  const t = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  src.buffer = hiss
  f.type = kind
  f.frequency.value = pitch
  f.Q.value = q
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, time / 4))
  g.gain.exponentialRampToValueAtTime(0.0001, t + time)
  src.connect(f).connect(g).connect(ctx.destination)
  src.start(t, Math.random() * 0.5)
  src.stop(t + time + 0.02)
}
/** A soft brush of air: fades in, the filter slides down, fades out. No hard start. */
function swish(time: number, gain: number) {
  note('swish', time, gain)
  if (muted) return
  prepareSound()
  if (!ctx || !hiss) return
  if (ctx.state === 'suspended') void ctx.resume()
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  src.buffer = hiss
  f.type = 'lowpass'
  f.Q.value = 0.3
  f.frequency.setValueAtTime(1400, t)
  f.frequency.exponentialRampToValueAtTime(380, t + time)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(gain, t + time * 0.35)
  g.gain.linearRampToValueAtTime(0.0001, t + time)
  src.connect(f).connect(g).connect(ctx.destination)
  src.start(t, Math.random() * 0.5)
  src.stop(t + time + 0.02)
}
let pan: { src: AudioBufferSourceNode; g: GainNode } | null = null
/** Steady frying, with small crackles on top. Ends by itself or with `hush`. */
function fry(time: number) {
  hush()
  note('fry', time)
  if (muted) return
  prepareSound()
  if (!ctx || !hiss) return
  if (ctx.state === 'suspended') void ctx.resume()
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  src.buffer = hiss
  src.loop = true
  f.type = 'highpass'
  f.frequency.value = 3600
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.075, t + 0.06)
  g.gain.exponentialRampToValueAtTime(0.03, t + time * 0.7)
  g.gain.exponentialRampToValueAtTime(0.0001, t + time)
  src.connect(f).connect(g).connect(ctx.destination)
  src.start(t)
  src.stop(t + time + 0.02)
  pan = { src, g }
  for (let i = 0; i < time * 6; i++) noise(0.02, 0.05, 2600 * vary(), 2, 0.1 + Math.random() * (time - 0.3))
}
function hush() {
  note('hush')
  try {
    pan?.src.stop()
  } catch {}
  pan = null
}
const vary = () => 0.94 + Math.random() * 0.12

export const sound = {
  pick: () => tone(420 * vary(), 640, 0.07, 0.05),
  /** weight 0 to 1: heavier parts land lower. */
  land: (weight: number) => tone((230 - weight * 110) * vary(), 70, 0.14, 0.22, 'triangle'),
  undo: () => tone(520 * vary(), 260, 0.1, 0.05),
  refuse: () => tone(170, 130, 0.12, 0.08, 'triangle'),
  /** One sound per kind of food. `n` small pieces patter one after the other. */
  arrive: (kind: 'wet' | 'slap' | 'crisp' | 'soft', n: number) => {
    if (kind === 'wet') return noise(0.42, 0.1, 520, 1.4)
    if (kind === 'slap') return noise(0.07, 0.3, 900, 0.6), tone(150 * vary(), 70, 0.1, 0.16, 'triangle')
    for (let i = 0; i < Math.min(n, 7); i++) {
      const at = i * 0.04 + Math.random() * 0.02
      if (kind === 'crisp') noise(0.035, 0.16, 3200 * vary(), 1.2, at)
      else noise(0.06, 0.12, 700 * vary(), 0.7, at)
    }
  },
  roll: (time: number) => noise(time, 0.07, 620, 0.5),
  /** Changing dish on the opening: quiet, because people swipe many times. */
  swap: () => swish(0.34, 0.022),
  fry,
  hush,
  cut: () => [0, 0.09, 0.18].forEach((d) => noise(0.08, 0.14, 2100, 1.6, d)),
  done: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.22, 0.07, 'sine', i * 0.09)),
  /** The kitchen printer: short buzzes while the ticket feeds out. */
  print: () => Array.from({ length: 12 }, (_, i) => noise(0.07, 0.05, 1800, 0.9, i * 0.13)),
}
