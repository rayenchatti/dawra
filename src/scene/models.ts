import { invalidate, useThree } from '@react-three/fiber'
import { useEffect, useSyncExternalStore } from 'react'
import { Box3, Float32BufferAttribute, Matrix4, Object3D, Mesh, MirroredRepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type BufferGeometry, type MeshStandardMaterial, type Texture, type WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SAUCES, bottle, bottleMat, curl, sauceMat } from './sauces'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

/** Which file belongs to which ingredient. */
const FILE: Record<string, string> = { harissa: 'harissa', mechouia: 'mechouia', thon: 'tuna', omelette: 'omelette', fromage: 'cheese', escalope: 'escalope', salami: 'salami', frites: 'fries', oignons: 'onion', chawarma: 'chawarma', mlewi: 'mlewi' }
export type Food = { heap: BufferGeometry; piece?: BufferGeometry; bowl?: BufferGeometry; mat: MeshStandardMaterial; /** The same look for drawing many copies at once. */ many: MeshStandardMaterial; /** What comes out of a bottle. */ sauce?: MeshStandardMaterial; bowlMat?: MeshStandardMaterial; size: Vector3; box: Box3 }
const ready: Record<string, Food> = {}
const pending: Record<string, Promise<Food>> = {}
const surfaces: Record<string, Texture> = {}
const waiting = new Set<() => void>()
let version = 0
const tell = () => {
  version++
  waiting.forEach((f) => f())
  invalidate()
}

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
/** Light that seems to come through the food, and how wet it looks. */
const INNER: Record<string, [string, number]> = { salami: ['#ffd9c2', 0.2], cheese: ['#ffdf8e', 0.18], mlewi: ['#ffd9c2', 0.1], onion: ['#ffd9c2', 0.22], fries: ['#ffd9c2', 0.14], omelette: ['#ffdf8e', 0.14], tuna: ['#ffc9a6', 0.24], escalope: ['#ffd9c2', 0.1], chawarma: ['#ffc9a6', 0.12] }
const SHINE: Record<string, number> = { harissa: 0.55, mechouia: 0.55, chawarma: 0.8, omelette: 0.8, onion: 0.75 }

const turned = new Object3D()
/** Copies of one shape, joined into a single one. Each copy: x, y, z, lean, turn, size. */
function many(geo: BufferGeometry, places: number[][]) {
  return mergeGeometries(
    places.map(([x, y, z, lean, turn, size]) => {
      turned.position.set(x, y, z)
      turned.rotation.set(0, turn, lean, 'ZXY')
      turned.scale.setScalar(size)
      turned.updateMatrix()
      const g = geo.clone()
      g.setAttribute('normal', new Float32BufferAttribute(Float32Array.from({ length: g.attributes.normal.count * 3 }, (_, i) => g.attributes.normal.getComponent(Math.floor(i / 3), i % 3)), 3))
      return g.applyMatrix4(turned.matrix)
    }),
  )
}

/** The sauces made in code: the bottle on the table, a curl for the cut, and the sauce itself. */
function mix(id: string): Food {
  const heap = bottle()
  heap.computeBoundingBox()
  const box = heap.boundingBox!
  const sauce = sauceMat(id)
  return { heap, piece: curl(), mat: bottleMat(id), many: sauce, sauce, size: box.getSize(new Vector3()), box }
}

async function read(id: string): Promise<Food> {
  if (SAUCES[id]) return mix(id)
  const file = FILE[id]
  const { scene } = await gltf.loadAsync(`${import.meta.env.BASE_URL}models/${file}.${import.meta.env.VITE_MODEL_EXT ?? 'glb'}`)
  scene.updateMatrixWorld(true)
  const out = {} as Food
  scene.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    // The small file stores whole numbers plus a scale: put the scale back into the shape once.
    const geo = m.geometry.clone()
    const P = geo.attributes.position
    const v = new Vector3()
    const flat = new Float32Array(P.count * 3)
    const at = new Matrix4().copy(m.matrixWorld)
    for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(at).toArray(flat, i * 3)
    geo.setAttribute('position', new Float32BufferAttribute(flat, 3))
    const kind = (o.name || o.parent!.name).replace(/_?\d+$/, '') as 'heap' | 'piece' | 'bowl'
    out[kind] = geo
    const mat = m.material as MeshStandardMaterial
    if (kind === 'bowl') return void (out.bowlMat = mat)
    out.mat = mat
  })
  const { mat } = out
  const [tint, power] = INNER[file] ?? ['#000000', 0]
  mat.aoMap = mat.roughnessMap
  mat.emissive.set(tint)
  mat.emissiveMap = mat.map
  mat.emissiveIntensity = power
  mat.roughness = SHINE[file] ?? 1
  if (file === 'mechouia') mat.color.setScalar(1.35)
  if (file === 'cheese') mat.color.set('#ffe6a6')
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) t.anisotropy = 4
  out.many = mat.clone()
  // One slice of salami is not a heap yet.
  if (id === 'salami') out.heap = many(out.heap, [0, 1, 2, 3].map((i) => [(i - 1.5) * 0.62, i * 0.14, (i % 2) * 0.1, i ? -0.3 : 0, i * 1.9, 1]))
  out.box = new Box3().setFromBufferAttribute(out.heap.attributes.position as never)
  if (out.bowl) out.box.union(new Box3().setFromBufferAttribute(out.bowl.attributes.position as never))
  out.size = out.box.getSize(new Vector3())
  return out
}

let renderer: WebGLRenderer | null = null
/** Loads once. The pictures go to the graphics card here, so no swipe or tap has to wait for them. */
export function load(id: string) {
  return (pending[id] ??= read(id).then((f) => {
    if (renderer) for (const t of [f.mat.map, f.mat.normalMap, f.mat.roughnessMap]) if (t) renderer.initTexture(t)
    ready[id] = f
    tell()
    return f
  }))
}
export async function loadSurface(name: string, repeat = 1, shift = 0) {
  if (surfaces[name]) return
  const t = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}surfaces/${name}.webp`)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = MirroredRepeatWrapping
  t.repeat.set(repeat, repeat)
  t.offset.set(shift, shift) // keeps the mirror lines out of view
  t.anisotropy = 8
  renderer?.initTexture(t)
  surfaces[name] = t
  tell()
}
export const food = (id: string): Food | undefined => ready[id]
export const surface = (name: string): Texture | undefined => surfaces[name]

/** Redraws the component when something new has arrived. */
export function useFood() {
  return useSyncExternalStore(
    (f) => (waiting.add(f), () => void waiting.delete(f)),
    () => version,
  )
}

/** First the mlewi in front with its ingredients, then everything else while the visitor looks at it. */
export function Loader({ first, onFirst, onFail }: { first: string[]; onFirst: () => void; onFail: (e: unknown) => void }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    renderer = gl
    let gone = false
    void (async () => {
      try {
        await Promise.all(['mlewi', ...first].map(load))
        if (gone) return
        onFirst()
        await Promise.all([loadSurface('marble', 2.2, -0.6), loadSurface('dough')])
        for (const id of [...Object.keys(FILE), ...Object.keys(SAUCES)]) if (!gone) await load(id)
        if (!gone) await loadSurface('steel', 4.4, -0.7)
      } catch (e) {
        onFail(e)
      }
    })()
    return () => {
      gone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per canvas
  }, [gl])
  return null
}
