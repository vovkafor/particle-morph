import { MathUtils, Vector3 } from 'three'

export const shapes = [
  {key: 'orbit', name: 'Orbit', description: 'A suspended core with tilted rings.'},
  {key: 'knot', name: 'Knot', description: 'A continuous loop threaded through itself.'},
  {key: 'lattice', name: 'Lattice', description: 'Intersections and struts in a cubic grid.'}
]
const tau = Math.PI * 2

export function sampleShape(key, count) {
  let seed = {orbit: 8849, knot: 3781, lattice: 6173}[key]
  if (!seed) throw new RangeError('Unknown particle shape')
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const yAxis = new Vector3(0, 1, 0)
  const xAxis = new Vector3(1, 0, 0)
  const ringTilts = [-.45, .16, .70]
  const latticeAngle = .59
  return Array.from({length: count}, () => {
    const theta = random() * tau
    const roll = random() * tau
    const depth = random()
    let point, normal, sizeScale = 1
    if (key === 'orbit' && depth < .64) {
      const y = random() * 2 - 1
      const r = Math.sqrt(1 - y * y)
      normal = new Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r)
      const radius = .263 + .035 * random() - .10 * random() ** 5
      point = normal.clone().multiplyScalar(radius)
    } else if (key === 'orbit') {
      const ring = Math.floor(random() * ringTilts.length)
      const radius = .362 + ring * .049 + .010 * Math.sin(theta * 7) + .014 * (random() - .5)
      normal = new Vector3(Math.cos(theta), 0, Math.sin(theta)).applyAxisAngle(xAxis, ringTilts[ring])
      point = normal.clone().multiplyScalar(radius)
      point.y += .026 * (random() - .5)
      sizeScale = .84
    } else if (key === 'knot') {
      const thickness = .055 * Math.sqrt(random())
      const radius = .29 + .10 * Math.cos(theta * 3)
      normal = new Vector3(Math.cos(theta * 2) * Math.cos(roll), Math.sin(roll), Math.sin(theta * 2) * Math.cos(roll))
      point = new Vector3(radius * Math.cos(theta * 2), .19 * Math.sin(theta * 3), radius * Math.sin(theta * 2))
        .addScaledVector(normal, thickness).applyAxisAngle(xAxis, .31)
      normal.applyAxisAngle(xAxis, .31)
    } else {
      const half = .264
      const axis = Math.floor(random() * 3)
      const a = (Math.floor(random() * 3) - 1) * half
      const b = (Math.floor(random() * 3) - 1) * half
      const run = depth < .20 ? (Math.floor(random() * 3) - 1) * half : MathUtils.lerp(-half, half, random())
      const radius = (.013 + (depth < .20 ? .021 : 0)) * Math.sqrt(random())
      point = new Vector3().setComponent(axis, run)
        .setComponent((axis + 1) % 3, a + Math.cos(roll) * radius)
        .setComponent((axis + 2) % 3, b + Math.sin(roll) * radius)
        .applyAxisAngle(yAxis, latticeAngle).applyAxisAngle(xAxis, -.22)
      normal = new Vector3().setComponent((axis + 1) % 3, Math.cos(roll))
        .setComponent((axis + 2) % 3, Math.sin(roll)).applyAxisAngle(yAxis, latticeAngle).applyAxisAngle(xAxis, -.22)
    }
    return {point, normal, depth, sizeScale}
  })
}
