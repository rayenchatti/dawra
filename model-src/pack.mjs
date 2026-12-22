// Packs for the site: node pack.mjs [names]. One file per ingredient in public/models:
// "heap" (bowls, opening), "piece" (one fry, one strip...: bread and cut), "bowl" if it has one. One shared picture.
import { NodeIO, Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { simplifyPrimitive, weldPrimitive, meshopt, textureCompress, prune, dedup, unpartition } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const OUT = '../public/models/'
mkdirSync(OUT, { recursive: true })

// heap: triangles to keep. pieces: which loose parts make one piece. piece: triangles to keep. size: picture width.
const JOBS = {
  harissa: { heap: 900, bowl: 420, size: 512 },
  mechouia: { heap: 1200, bowl: 420, size: 512 },
  tuna: { heap: 1900, piece: 150, size: 448 },
  omelette: { heap: 1500, size: 640 },
  cheese: { heap: 3100, strands: 78, clump: 11, size: 0 },
  escalope: { heap: 1800, piece: 240, pick: 3, size: 640 },
  salami: { heap: 260, piece: 200, size: 512 },
  fries: { heap: 1700, piece: 90, size: 512 },
  onion: { heap: 1700, piece: 200, pick: 1, size: 512 },
  chawarma: { heap: 2100, piece: 170, pick: 'light', size: 400 },
  mlewi: { heap: 6500, lite: 1800, only: 'bread', size: 2048, quality: 44 },
}

const get = (prim) => {
  const idx = [...prim.getIndices().getArray()]
  const at = {}
  for (const s of prim.listSemantics()) {
    const a = prim.getAttribute(s), n = a.getElementSize(), v = new Float32Array(a.getCount() * n), e = []
    for (let i = 0; i < a.getCount(); i++) a.getElement(i, e), v.set(e.slice(0, n), i * n)
    at[s] = { v, n }
  }
  return { idx, at }
}
/** Loose parts: triangles connected through equal positions. */
function parts({ idx, at }) {
  const P = at.POSITION.v, n = P.length / 3, up = Array.from({ length: n }, (_, i) => i), seen = new Map()
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 5e4)).join(); if (seen.has(k)) up[root(i)] = root(seen.get(k)); else seen.set(k, i) }
  for (let i = 0; i < idx.length; i += 3) { const r = root(idx[i]); up[root(idx[i + 1])] = r; up[root(idx[i + 2])] = r }
  const g = new Map()
  for (let i = 0; i < idx.length; i += 3) { const r = root(idx[i]); if (!g.has(r)) g.set(r, []); g.get(r).push(idx[i], idx[i + 1], idx[i + 2]) }
  return [...g.values()]
}
function take({ at }, tri) {
  const map = new Map(), idx = tri.map((i) => { if (!map.has(i)) map.set(i, map.size); return map.get(i) }), out = {}
  for (const s in at) { const { v, n } = at[s], o = new Float32Array(map.size * n); for (const [a, b] of map) o.set(v.subarray(a * n, a * n + n), b * n); out[s] = { v: o, n } }
  return { idx, at: out }
}
/** Turns a piece so its longest side runs along x and its thinnest along y, centred. */
function align(g) {
  const P = g.at.POSITION.v, n = P.length / 3, c = [0, 0, 0]
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[j] += P[i * 3 + j] / n
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (P[i * 3 + a] - c[a]) * (P[i * 3 + b] - c[b])
  let V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let s = 0; s < 40; s++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    const t = 0.5 * Math.atan2(2 * C[p][q], C[q][q] - C[p][p]), co = Math.cos(t), si = Math.sin(t)
    for (let k = 0; k < 3; k++) { const a = C[k][p], b = C[k][q]; C[k][p] = co * a - si * b; C[k][q] = si * a + co * b }
    for (let k = 0; k < 3; k++) { const a = C[p][k], b = C[q][k]; C[p][k] = co * a - si * b; C[q][k] = si * a + co * b }
    for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = co * a - si * b; V[k][q] = si * a + co * b }
  }
  const o = [0, 1, 2].sort((a, b) => C[b][b] - C[a][a]), ax = [o[0], o[2], o[1]].map((i) => [V[0][i], V[1][i], V[2][i]])
  const cr = [ax[0][1] * ax[1][2] - ax[0][2] * ax[1][1], ax[0][2] * ax[1][0] - ax[0][0] * ax[1][2], ax[0][0] * ax[1][1] - ax[0][1] * ax[1][0]]
  if (cr[0] * ax[2][0] + cr[1] * ax[2][1] + cr[2] * ax[2][2] < 0) ax[2] = ax[2].map((v) => -v)
  const turn = (A, sub) => { for (let i = 0; i < A.length; i += 3) { const p = [A[i] - sub[0], A[i + 1] - sub[1], A[i + 2] - sub[2]]; for (let j = 0; j < 3; j++) A[i + j] = ax[j][0] * p[0] + ax[j][1] * p[1] + ax[j][2] * p[2] } }
  turn(P, c); turn(g.at.NORMAL.v, [0, 0, 0])
  const lo = [9, 9, 9], hi = [-9, -9, -9]
  for (let i = 0; i < P.length; i++) lo[i % 3] = Math.min(lo[i % 3], P[i]), hi[i % 3] = Math.max(hi[i % 3], P[i])
  for (let i = 0; i < P.length; i++) P[i] -= (lo[i % 3] + hi[i % 3]) / 2
  return g
}

const only = process.argv.slice(2), table = []
for (const [name, job] of Object.entries(JOBS)) {
  if (only.length && !only.includes(name)) continue
  const doc = await io.read(`build/lite/${name}.glb`), root = doc.getRoot(), buffer = root.listBuffers()[0], scene = root.listScenes()[0]
  const all = root.listNodes().filter((n) => n.getMesh()).map((n) => ({ name: n.getName(), prim: n.getMesh().listPrimitives()[0], node: n }))
  const bowl = all.find((x) => x.name === 'bowl'), main = all.find((x) => (job.only ? x.name === job.only : x.name !== 'bowl'))
  const src = get(main.prim), mat = main.prim.getMaterial()
  const add = (label, g, material, keep) => {
    const p = doc.createPrimitive().setMaterial(material).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(g.idx)).setBuffer(buffer))
    for (const s in g.at) p.setAttribute(s, doc.createAccessor().setType({ 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }[g.at[s].n]).setArray(g.at[s].v).setBuffer(buffer))
    weldPrimitive(p)
    const n = p.getIndices().getCount() / 3
    if (n > keep) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: keep / n, error: 0.05 })
    scene.addChild(doc.createNode(label).setMesh(doc.createMesh(label).addPrimitive(p)))
    return Math.round(p.getIndices().getCount() / 3)
  }
  const loose = parts(src).sort((a, b) => b.length - a.length), made = {}
  if (job.strands) {
    // Grated cheese: fewer, thicker strands, and one small tuft as the piece.
    const r = (i) => { const x = Math.sin(i * 91.7) * 4375.5; return x - Math.floor(x) }
    const mid = (t) => { const c = [0, 0, 0]; for (const i of t) for (let j = 0; j < 3; j++) c[j] += src.at.POSITION.v[i * 3 + j] / t.length; return c }
    // The wedge (cut open at its sharp edges, so many parts) is wider than any shred: always in the heap, never in the tuft.
    const shreds = loose.filter((t) => t.length === 36 * 3), rest = loose.filter((t) => t.length !== 36 * 3)
    const pickd = shreds.map((t, i) => [r(i), t]).sort((a, b) => a[0] - b[0]).slice(0, job.strands).map((x) => x[1])
    const near = shreds.map((t) => [Math.hypot(mid(t)[0], mid(t)[1] * 2, mid(t)[2]), t]).sort((a, b) => a[0] - b[0]).slice(0, job.clump).map((x) => x[1])
    made.heap = add('heap', take(src, [...pickd, ...rest].flat()), mat, job.heap)
    made.piece = add('piece', align(take(src, near.flat())), mat, 300)
  } else {
    made.heap = add('heap', take(src, loose.flat()), mat, job.heap)
    // 'light': the piece that lies on top, with the least shade kept in its corners.
    const shadeOf = (t) => t.reduce((a, i) => a + src.at.COLOR_0.v[i * src.at.COLOR_0.n], 0) / t.length
    const one = job.pick === 'light' ? loose.reduce((a, t) => (shadeOf(t) > shadeOf(a) ? t : a)) : loose[job.pick ?? 0]
    if (job.piece) made.piece = add('piece', align(take(src, one)), mat, job.piece)
    // A lighter copy of the whole thing, for when many are on screen.
    if (job.lite) made.piece = add('piece', take(src, loose.flat()), mat, job.lite)
  }
  if (bowl) made.bowl = add('bowl', get(bowl.prim), bowl.prim.getMaterial(), job.bowl)
  for (const x of all) x.node.dispose()
  mat.setName(name)
  // Picture sizes by role: colour full, relief at most 1024, shine half.
  for (const [t, role] of [[mat.getBaseColorTexture(), 'c'], [mat.getNormalTexture(), 'n'], [mat.getMetallicRoughnessTexture(), 'r']]) if (t) {
    const w = role === 'c' ? job.size : role === 'n' ? Math.min(768, job.size) : job.size / 2
    t.setImage(new Uint8Array(await sharp(t.getImage()).resize(w, w).webp({ quality: job.quality ?? (role === 'c' ? 74 : 50), effort: 6, smartSubsample: true }).toBuffer())).setMimeType('image/webp')
  }
  doc.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true)
  await doc.transform(prune({ keepAttributes: true }), dedup(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(`${OUT}${name}.glb`, doc)
  table.push(`${name.padEnd(9)} ${String(Math.round(statSync(`${OUT}${name}.glb`).size / 1024)).padStart(4)} KB  ${JSON.stringify(made)}  ${loose.length} loose parts`)
}
console.log(table.join('\n'))
const lic = OUT + 'licences.json'
const had = JSON.parse(readFileSync(lic, 'utf8'))
writeFileSync(lic, JSON.stringify(Object.assign(had, Object.fromEntries(Object.keys(JOBS).map((n) => [`${n}.glb`, { source: 'own work, made in Blender from code (projects/mleoui/model-src)', licence: 'own work' }]))), null, 2))
