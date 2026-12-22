// Realism test of the food models. Not part of the site.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const $ = (id: string) => document.getElementById(id)!
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.toneMapping = THREE.NeutralToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
document.body.prepend(renderer.domElement)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, 1, 1, 80)

// Light: a small photo studio, two soft boxes and a warm room, kept as the reflections.
{
  const room = new THREE.Scene()
  room.background = new THREE.Color('#4a3527')
  const box = (x: number, y: number, z: number, w: number, h: number, power: number, colour: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  box(-5, 6, 4, 5, 5, 9, '#fff4e4')
  box(6, 2, 4, 3, 6, 3, '#fff8f0')
  box(3, 5, -6, 6, 3, 7, '#ffe2bd')
  box(0, -6, 0, 12, 12, 0.7, '#d9b08a')
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture
  scene.environmentIntensity = 0.95
}
const key = new THREE.DirectionalLight('#fff6ea', 2.7)
key.position.set(-6, 11, 9)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
key.shadow.radius = 5
key.shadow.bias = -0.0006
key.shadow.normalBias = 0.03
const rim = new THREE.DirectionalLight('#ffd9ae', 1.6)
rim.position.set(6, 5, -8)
scene.add(key, key.target, rim)

type Item = { name: string; g: THREE.Group; home: THREE.Vector3; turn: THREE.Euler; size: number; near: number; pose: THREE.Euler; phase: number; s: number; spin: THREE.Quaternion }
const items: Item[] = []
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const wet: Record<string, Partial<THREE.MeshPhysicalMaterialParameters>> = {
  mechouia: { clearcoat: 1, clearcoatRoughness: 0.12 },
  olive: { clearcoat: 0.12, clearcoatRoughness: 0.35, color: '#fff2dc' },
  filling: { clearcoat: 0.35, clearcoatRoughness: 0.25 },
  glaze: { clearcoat: 0.7, clearcoatRoughness: 0.08 },
  terre: { clearcoat: 0.6, clearcoatRoughness: 0.12 },
  harissa: { clearcoat: 0.8, clearcoatRoughness: 0.16 },
  onion: { clearcoat: 0.5, clearcoatRoughness: 0.15 },
  omelette: { clearcoat: 0.25, clearcoatRoughness: 0.3 },
  escalope: { clearcoat: 0.25, clearcoatRoughness: 0.3 },
}
const glow: Record<string, number> = { salami: 0.2, cheese: 0.16, bread: 0.1, filling: 0.14, tuna: 0.1, mechouia: 0.06, olive: 0.03, fries: 0.14, harissa: 0.08, omelette: 0.14, escalope: 0.1, onion: 0.22 }
async function load(file: string) {
  const { scene: g } = await loader.loadAsync(`/models/${file}.glb`)
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.castShadow = ['mlewi', 'salami', 'escalope', 'omelette'].includes(file)
    o.receiveShadow = true
    let m = o.material as THREE.MeshStandardMaterial
    if (wet[m.name]) {
      const p = new THREE.MeshPhysicalMaterial()
      THREE.MeshStandardMaterial.prototype.copy.call(p, m)
      p.defines = { STANDARD: '', PHYSICAL: '' }
      p.setValues(wet[m.name])
      o.material = m = p
    }
    m.side = THREE.FrontSide
    m.aoMap = m.roughnessMap
    // food lets a little light through: its own colour glows faintly in the shade
    m.emissive.set('#ffd9c2')
    m.emissiveMap = m.map
    m.emissiveIntensity = glow[m.name] ?? 0.1
    if (m.name === 'cheese' || m.name === 'omelette') m.emissive.set('#ffdf8e')
    if (m.name === 'escalope') m.emissive.set('#ffe0b0')
    if (m.name === 'glaze' || m.name === 'terre') m.emissive.set('#000')
    if (m.name === 'salami') m.normalScale.set(1.4, 1.4)
    if (m.name === 'bread') m.normalScale.set(1.15, 1.15)
    for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8
  })
  return g
}
const E = (x: number, y: number, z: number) => new THREE.Euler(x, y, z)
function add(name: string, o: THREE.Object3D, at: [number, number, number], size: number, turn = E(0, 0, 0), near = 3, pose = E(0.75, 0, 0)) {
  const g = new THREE.Group()
  g.add(o)
  scene.add(g)
  items.push({ name, g, home: new THREE.Vector3(...at), turn, size, near, pose, phase: items.length * 1.7, s: 1, spin: new THREE.Quaternion() })
}

const put = (o: THREE.Object3D, name: string, list: [[number, number, number], number, THREE.Euler][], near: number, pose: THREE.Euler) => list.forEach(([p, s, r], i) => add(name, i ? o.clone() : o, p, s, r, near, pose))

let focus = 'tout'
let dist = 24
const wide = () => innerWidth > innerHeight
const spin = new THREE.Quaternion()
const speed = new THREE.Vector2()
const tmp = { v: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(), X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0) }

function place(t: number, dt: number) {
  const ease = still ? 1 : 1 - Math.exp(-dt * 5)
  let taken = false
  for (const i of items) {
    const all = focus === 'tout'
    const on = !all && !taken && (i.name === focus || (focus === 'coupe' && i.name === 'mlewi'))
    if (on) taken = true
    const h = wide() ? tmp.v.set(i.home.y * 1.05, -i.home.x * 0.85, i.home.z) : tmp.v.copy(i.home)
    if (on) h.set(0, focus === 'coupe' ? -1.5 : 0, 2)
    else if (!all) h.multiplyScalar(3.2).setZ(-6)
    if (i.name === 'mlewi' && !all && !on) h.set(0, 14, -6)
    const bob = still ? 0 : Math.sin(t * 0.9 + i.phase) * (on ? 0.06 : 0.14)
    i.g.position.lerp(h.setY(h.y + bob * ease * 4), ease)
    const size = on ? (focus === 'coupe' ? 2.2 : i.near) : i.size
    i.g.scale.setScalar(i.g.scale.x + (size - i.g.scale.x) * ease)
    const r = on && focus !== 'coupe' && i.name !== 'mlewi' ? i.pose : i.turn
    const sway = still ? 0 : 1
    tmp.q.setFromEuler(tmp.e.set(r.x + Math.sin(t * 0.5 + i.phase) * 0.12 * sway, r.y + Math.sin(t * 0.37 + i.phase) * (i.name === 'mlewi' ? 0.12 : 0.4) * sway, r.z + Math.cos(t * 0.43 + i.phase) * 0.08 * sway))
    if (on || (all && i.name === 'mlewi')) tmp.q.premultiply(spin)
    i.g.quaternion.slerp(tmp.q, still ? 1 : Math.min(1, ease * 2.2))
  }
  if (!held) {
    turn(speed.x, speed.y)
    speed.multiplyScalar(Math.exp(-dt * 3.2))
  }
}
function turn(x: number, y: number) {
  spin.premultiply(tmp.q.setFromAxisAngle(tmp.Y, x)).premultiply(tmp.q.setFromAxisAngle(tmp.X, y))
}

// Drag to turn
let held = false
const c = renderer.domElement
c.onpointerdown = (e) => { held = true; speed.set(0, 0); c.setPointerCapture(e.pointerId) }
c.onpointermove = (e) => { if (held) { speed.set(e.movementX * 0.0075, e.movementY * 0.0075); turn(speed.x, speed.y); if (still) frame(performance.now()) } }
c.onpointerup = c.onpointercancel = () => { held = false }
const buttons = [...document.querySelectorAll('button')]
function show(v: string) {
  focus = v
  spin.identity()
  speed.set(0, 0)
  for (const x of buttons) x.setAttribute('aria-pressed', String(x.dataset.v === v))
  buttons.find((x) => x.dataset.v === v)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  if (still) frame(performance.now())
}
for (const b of buttons) b.onclick = () => show(b.dataset.v!)

function size() {
  const a = innerWidth / innerHeight
  camera.aspect = a
  const t = Math.tan((camera.fov * Math.PI) / 360)
  dist = Math.max(3.15 / (t * a), (wide() ? 3.9 : 6.9) / t)
  camera.position.set(0, wide() ? 1.5 : 2, dist)
  camera.lookAt(0, 0, 0)
  camera.updateProjectionMatrix()
  const s = key.shadow.camera
  Object.assign(s, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 })
  s.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  if (still) frame(performance.now())
}
addEventListener('resize', size)

let last = 0, n = 0, since = 0
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  place(now / 1000, dt)
  renderer.render(scene, camera)
  n++
  if (now - since > 1000) {
    if (since && !still) $('speed').textContent = `${Math.round((n * 1000) / (now - since))} images/s`
    n = 0
    since = now
  }
}
const run = () => { last = performance.now(); since = 0; renderer.setAnimationLoop(document.hidden || still ? null : frame) }
document.addEventListener('visibilitychange', run)

Promise.all(['mlewi', 'salami', 'cheese', 'tuna', 'mechouia', 'olive'].map(load)).then(
  ([mlewi, salami, cheese, tuna, mechouia, olive]) => {
    const pair = new THREE.Group()
    const a = mlewi, b = mlewi.clone()
    a.position.set(-2.75, -0.55, 1.2)
    a.rotation.set(0, -1.4, 0.03, 'YXZ')
    b.position.set(-0.6, 0.72, -0.15)
    b.rotation.set(-0.28, -0.36, 0.12, 'YXZ')
    pair.add(a, b)
    add('mlewi', pair, [0, 0, 0], 0.94, E(0.16, 0, 0), 0.92)
    // salami is served as a little fan of slices
    const fan = new THREE.Group()
    for (let i = 0; i < 4; i++) {
      const x = salami.clone()
      x.position.set((i - 1.5) * 0.62, i * 0.13, (i % 2) * 0.06)
      x.rotation.set(0, i * 1.9, i ? -0.3 : 0, 'ZXY')
      fan.add(x)
    }
    add('salami', fan, [-1.75, 3.55, 0.6], 0.62, E(0.85, 0.15, 0.3), 1.2, E(0.7, 0.1, 0.12))
    put(tuna, 'thon', [[[1.75, 3.5, 0.8], 0.8, E(0.7, 0, 0.1)]], 2.1, E(0.8, 0, 0))
    put(cheese, 'fromage', [[[1.75, -2.75, 1], 0.72, E(0.9, 0.3, -0.15)]], 1.9, E(0.95, 0, 0))
    put(mechouia, 'mechouia', [[[-1.6, -4.65, 0.6], 0.8, E(0.75, 0, 0.16)]], 1.75, E(0.8, 0, 0))
    put(olive, 'olive', [[[0.1, -3.7, 1.2], 0.34, E(1, 0.3, 0.5)], [[0.0, 4.15, 1], 0.3, E(0.4, 1, 1.2)], [[2.45, 1.7, 0], 0.32, E(1.5, 0, 0.8)]], 1.7, E(0.5, 0, 1))
    $('note').textContent = 'Glisse pour tourner'
    size()
    last = performance.now() - 1000
    for (const i of items) { i.g.position.copy(i.home); i.g.scale.setScalar(i.size) }
    const want = new URLSearchParams(location.search).get('v')
    if (want) show(want)
    if (still) frame(performance.now())
    run()
    document.body.dataset.ready = '1'
    // the other five arrive just after, so the first picture is not held back
    Promise.all(['fries', 'harissa', 'omelette', 'escalope', 'onion'].map(load)).then(([fries, harissa, omelette, escalope, onion]) => {
      omelette.rotation.y = 1.2
      escalope.rotation.y = 0.5
      const breast = new THREE.Group().add(escalope)
      const egg = new THREE.Group().add(omelette)
      const from = items.length
      put(fries, 'frites', [[[-1.65, 5.2, 0.4], 0.56, E(0.75, 0.2, 0.2)]], 1.75, E(0.8, 0, 0))
      put(egg, 'omelette', [[[1.6, 5.2, 0.4], 0.68, E(0.85, 0.5, -0.2)]], 1.6, E(0.85, 0.35, 0))
      put(breast, 'escalope', [[[-1.65, -2.7, 1], 0.72, E(0.6, 0, 0.1)]], 1.75, E(0.6, 0, -0.08))
      put(harissa, 'harissa', [[[1.55, -4.75, 0.6], 0.84, E(0.75, 0, -0.14)]], 2, E(0.85, 0, 0))
      put(onion, 'oignon', [[[-2.15, 1.95, -0.4], 0.55, E(0.9, 0, 0.3)]], 1.6, E(0.85, 0, 0))
      for (const i of items.slice(from)) { i.g.position.copy(i.home); i.g.scale.setScalar(still ? i.size : 0.01) }
      if (still) frame(performance.now())
      document.body.dataset.ready = '2'
    }, () => {})
    Object.assign(window, { info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) })
  },
  () => ($('note').textContent = 'Les modèles ne se chargent pas'),
)
