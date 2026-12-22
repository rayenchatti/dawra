import { useMemo } from 'react'
import { CanvasTexture, DoubleSide, Float32BufferAttribute, BufferGeometry, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import { heroPose } from './tour'

/** A paper bag pulled tight around the bottom of the mlewi, as it is handed over the counter: closed at the bottom, cut
 *  straight at the top, the shop's print on the front. Built along x like the half in the opening: the closed end
 *  of the bread at about -0.68, the cut at 0.65. */
const BOTTOM = -0.86
const TOP = 0.06
const pos = new Vector3()
const q = new Quaternion()

/** Our own print: a rolled mlewi seen from its end (a spiral) in a ring, the name, one line under it. */
function print() {
  const W = 2048
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#f4f0e8'
  g.fillRect(0, 0, W, H)
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 5000; i++) {
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '125,104,80' : '255,255,255'},${0.04 + rnd() * 0.06})`
    g.lineWidth = 0.6 + rnd() * 1.2
    const x = rnd() * W
    const y = rnd() * H
    const a = rnd() * 6.28
    const l = 4 + rnd() * 16
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    g.stroke()
  }
  // The front is the right half of the picture; its middle is at x = 3W / 4.
  const red = '#a52a17'
  const cx = (3 * W) / 4 + 70 // the phone sees the bag a little from the side
  const cy = H * 0.36
  g.strokeStyle = red
  g.fillStyle = red
  g.lineCap = 'round'
  g.lineWidth = 14
  g.beginPath()
  g.arc(cx, cy, 120, 0, Math.PI * 2)
  g.stroke()
  g.lineWidth = 16
  g.beginPath()
  for (let a = 0; a < Math.PI * 2 * 3.2; a += 0.05) g.lineTo(cx + Math.cos(a) * (12 + a * 4.6), cy + Math.sin(a) * (12 + a * 4.6))
  g.stroke()
  const font = getComputedStyle(document.documentElement).getPropertyValue('--big') || 'Impact, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `400 132px ${font}`
  g.fillText('DAWRA', cx, cy + 228)
  g.font = `600 34px system-ui, sans-serif`
  g.fillText('M L E W I   T U N I S I E N', cx, cy + 318)
  g.fillRect(cx - 230, cy + 352, 460, 4)
  g.font = `italic 400 34px Georgia, serif`
  g.fillText('Roulé devant toi', cx, cy + 400)
  // Oil from the warm bread, see-through, mostly high up.
  for (let i = 0; i < 12; i++) {
    const x = rnd() * W
    const y = H * (0.03 + rnd() * 0.32)
    const r = 26 + rnd() * 70
    const s = g.createRadialGradient(x, y, 0, x, y, r)
    s.addColorStop(0, 'rgba(200,154,76,0.28)')
    s.addColorStop(0.7, 'rgba(200,154,76,0.12)')
    s.addColorStop(1, 'rgba(200,154,76,0)')
    g.fillStyle = s
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** `front`: the side of the roll that faces the visitor, as an angle around x. */
function bag(R: number, front: number) {
  const nu = 72
  const nv = 30
  const P: number[] = []
  const UV: number[] = []
  const I: number[] = []
  const fy = Math.cos(front)
  const fz = Math.sin(front)
  const wide = R * 1.19 // tight: just outside the bread
  const deep = R * 1.17
  for (let i = 0; i <= nu; i++) {
    // phi = pi / 2 is the middle of the front. The picture runs the other way round, or the print reads backwards.
    const phi = (i / nu) * Math.PI * 2
    for (let j = 0; j <= nv; j++) {
      const t = j / nv
      const x = BOTTOM + (TOP - BOTTOM) * t + 0.012 * Math.sin(phi * 9) * t ** 6
      // Flat front and back, creased at the sides. Pressed flat at the bottom seam.
      const shut = 1 - Math.min(1, Math.max(0, (-0.68 - x) / 0.16)) ** 0.8
      const s = Math.sin(phi)
      let a = wide * Math.cos(phi)
      let b = deep * Math.sign(s) * Math.abs(s) ** 0.85 * shut
      // Crumpled where the hand holds it, and creased across here and there.
      const crumple = 0.006 * Math.sin(phi * 6 + x * 17) * Math.sin(x * 23 - phi * 3) + 0.006 * Math.sin(phi * 19 + x * 41)
      const crease = 0.012 * Math.max(0, 1 - Math.abs(x + 0.28 + 0.04 * Math.cos(phi * 2)) / 0.03) - 0.008 * Math.max(0, 1 - Math.abs(x + 0.5 - 0.05 * Math.sin(phi)) / 0.025)
      const k = 1 + (crumple + crease) * 0.9 + 0.015 * t ** 8
      a *= k
      b *= k
      P.push(x, a * -fz + b * fy, a * fy + b * fz)
      UV.push(1 - i / nu, 0.04 + 0.92 * t)
      if (i < nu && j < nv) {
        const n = i * (nv + 1) + j
        I.push(n, n + 1, n + nv + 2, n, n + nv + 2, n + nv + 1)
      }
    }
  }
  const g = new BufferGeometry()
  g.setIndex(I)
  g.setAttribute('position', new Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new Float32BufferAttribute(UV, 2))
  g.computeVertexNormals()
  return g
}

let front = NaN
/** The side of the roll that faces the visitor in the opening. */
function facing() {
  if (!Number.isNaN(front)) return front
  heroPose(0, pos, q)
  const v = new Vector3(0, 0, 1).applyQuaternion(q.invert())
  return (front = Math.atan2(v.z, v.y))
}

let paper: MeshStandardMaterial | undefined
function material() {
  if (paper) return paper
  paper = new MeshStandardMaterial({ map: print(), side: DoubleSide, roughness: 0.8 })
  // The print is only on the outside: inside, plain paper.
  paper.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.86, 0.81, 0.73);')
  }
  return paper
}

export function Wrap({ R }: { R: number }) {
  const f = facing()
  const geo = useMemo(() => bag(R, f), [R, f])
  return <mesh geometry={geo} material={material()} receiveShadow />
}
