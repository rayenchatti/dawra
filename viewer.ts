// Only for looking at the model. Not part of the site.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const note = document.getElementById('note')!
const phone = Math.min(innerWidth, innerHeight) < 600
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 0.95
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
document.body.prepend(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color('#cfc6b8')
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.5
const sun = new THREE.DirectionalLight('#ffe9cf', 2.7)
sun.position.set(2.2, 3, 2.4)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.radius = 6
sun.shadow.normalBias = 0.01
Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 8 })
const back = new THREE.DirectionalLight('#ffd2a0', 1.2)
back.position.set(-2, 1.6, -2.5)
const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.32 }))
floor.receiveShadow = true
scene.add(sun, back, floor)

const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 30)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enablePan = false
controls.minDistance = 0.8
controls.maxDistance = 12
controls.maxPolarAngle = 1.52
const draw = () => renderer.render(scene, camera)
controls.addEventListener('change', draw)

const views: Record<string, [number[], number[]]> = {
  side: [[2.3, 1.5, 1.9], [0, 0.2, 0]],
  end: [[0.4, 0.75, 2.4], [0, 0.22, 0.7]],
  top: [[0.9, 1.6, 0.2], [0, 0.3, 0]],
}
function view(name: string) {
  const [from, to] = views[name]
  const far = Math.max(1, 1.35 / (innerWidth / innerHeight))
  controls.target.fromArray(to)
  camera.position.fromArray(from).sub(controls.target).multiplyScalar(name === 'side' ? far : Math.min(far, 1.7)).add(controls.target)
  controls.update()
  draw()
}
for (const b of document.querySelectorAll('button')) b.onclick = () => view(b.dataset.v!)

function size() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  draw()
}
addEventListener('resize', size)
size()
view(new URLSearchParams(location.search).get('v') ?? 'side')

new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/mleoui${phone ? '-phone' : ''}.glb`).then(
  (g) => {
    g.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = o.receiveShadow = true
        for (const k of ['map', 'normalMap', 'roughnessMap'] as const) if (o.material[k]) o.material[k].anisotropy = 8
      }
    })
    scene.add(g.scene)
    draw()
    note.textContent = 'Drag to turn, pinch or scroll to zoom'
    document.body.dataset.ready = '1'
  },
  () => (note.textContent = 'The model could not be loaded'),
)
