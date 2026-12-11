import * as T from 'three'
import { createParticles } from './particles.js'
import { sampleShape, shapes } from './shapes.js'

const canvas = document.querySelector('#simulation')
const controls = [...document.querySelectorAll('[data-shape]')]
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const count = canvas.parentElement.clientWidth < 530 ? 8200 : 14600
document.querySelector('#particle-count').textContent = count.toLocaleString('en-US') + ' particles'

function start() {
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true})
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, .05, 30)
  const sculpture = createParticles('orbit', sampleShape, count)
  const group = new T.Group()
  scene.add(group)
  group.add(sculpture)
  sculpture.position.y = .038

  const base = new T.Mesh(new T.CylinderGeometry(.661, .608, .08, 96),
    new T.MeshStandardMaterial({color: 0x203c4c, metalness: .55, roughness: .29}))
  base.position.y = -.474
  const key = new T.DirectionalLight(0xc4f5ff, 2.5)
  key.position.set(1, 3, 4)
  scene.add(key, new T.HemisphereLight(0xc2e9ff, 0x26333f, 1.9))
  group.add(base)

  function ring(radius, y, thickness, color, opacity, arc = 2 * Math.PI) {
    const geom = new T.TorusGeometry(radius, thickness, 8, 150, arc).rotateX(Math.PI / 2)
    const mesh = new T.Mesh(geom, new T.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false}))
    mesh.position.y = y
    group.add(mesh)
    return mesh
  }
  ring(.646, -.451, .005, 0xa4deee, .76)
  ring(.657, -.432, .002, 0xdaeafd, .52)
  ring(.507, -.431, .0018, 0x76c0db, .46)
  ring(.391, -.430, .0017, 0x76c0db, .26)
  ring(.608, .558, .0038, 0xd8f7ff, .50, Math.PI * .89)
  ring(.608, .558, .0038, 0x7cb5cd, .56, Math.PI * .86).rotation.y = 3.2
  ring(.614, .572, .0017, 0x80c4dc, .23)

  const container = new T.Mesh(new T.CylinderGeometry(.608, .655, .99, 128, 1, true),
    new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec3 normalView, eye;
        varying float height;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          normalView = normalMatrix * normal;
          eye = -p.xyz;
          height = position.y;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 normalView, eye;
        varying float height;
        void main() {
          vec3 n = normalize(normalView);
          float rim = pow(1. - max(0., dot(n, normalize(eye))), 3.9);
          float stripe = pow(max(0., dot(n, normalize(vec3(-.9, .02, .35)))), 44.);
          float edge = smoothstep(.34, .49, abs(height));
          gl_FragColor = vec4(.47, .74, .85, .007 + .095 * rim + .062 * stripe + .031 * edge);
        }`
    }))
  container.position.y = .064
  container.renderOrder = 3
  group.add(container)

  const cursor = new T.Vector2()
  const previous = new T.Vector3()
  const current = new T.Vector3()
  const ray = new T.Raycaster()
  const plane = new T.Plane(new T.Vector3(0, 0, 1), 0)
  const strokes = []
  let tracking = false
  let lastPointer = 0
  let selected = 0
  let direction = 1
  document.querySelector('#shape-name').setAttribute('aria-live', 'polite')

  function select(index) {
    if (index === selected) return
    direction = Math.sign(index - selected)
    selected = index
    for (const [i, button] of controls.entries()) button.setAttribute('aria-pressed', String(i === index))
    document.querySelector('#shape-name').textContent = shapes[index].name
    document.querySelector('#shape-detail').textContent = shapes[index].description
  }
  controls.forEach((button, i) => button.addEventListener('click', () => select(i)))
  canvas.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect()
    cursor.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
    ray.setFromCamera(cursor, camera)
    if (!ray.ray.intersectPlane(plane, current)) return
    sculpture.worldToLocal(current)
    const dx = current.x - previous.x, dy = current.y - previous.y
    const length = Math.hypot(dx, dy)
    if (tracking && length > .001) {
      const speed = length / Math.max(.008, (event.timeStamp - lastPointer) / 1000)
      const strength = T.MathUtils.smoothstep(speed, .18, 5.3)
      strokes.push({x: previous.x, y: previous.y, dx, dy, length, strength})
      if (strokes.length > 4) strokes.shift()
    }
    previous.copy(current)
    lastPointer = event.timeStamp
    tracking = true
  })
  canvas.addEventListener('pointerleave', () => { tracking = false })
  canvas.addEventListener('pointercancel', () => { tracking = false })
  canvas.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') tracking = false })

  new ResizeObserver(() => {
    const {clientWidth: width, clientHeight: height} = canvas
    if (!width || !height) return
    camera.aspect = width / height
    camera.position.set(0, .51, Math.max(2.48, 2.38 / camera.aspect))
    camera.lookAt(0, .07, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
    renderer.setSize(width, height, false)
  }).observe(canvas)

  let lastTime = 0
  renderer.setAnimationLoop(milliseconds => {
    const time = milliseconds / 1000
    const dt = Math.min(.034, Math.max(.001, time - lastTime))
    lastTime = time
    sculpture.rotation.y = motion.matches ? 0 : Math.sin(time * .36) * .14
    sculpture.animate(shapes[selected].key, direction, strokes, dt, time, motion.matches)
    strokes.length = 0
    renderer.render(scene, camera)
  })
}

try {
  start()
} catch (error) {
  console.warn(error)
  document.querySelector('.fallback').hidden = false
  controls.forEach(button => { button.disabled = true })
}
