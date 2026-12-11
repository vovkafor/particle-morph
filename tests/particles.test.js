import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createParticles } from '../src/particles.js'
import { sampleShape, shapes } from '../src/shapes.js'

test('every shape is repeatable and fits inside the chamber', () => {
  for (const {key} of shapes) {
    const beads = sampleShape(key, 800)
    assert.deepEqual(beads, sampleShape(key, 800))
    for (const {point, normal} of beads) {
      assert.ok(Math.hypot(point.x, point.z) < .60)
      assert.ok(point.y > -.436 && point.y < .473)
      assert.ok(Math.abs(normal.length() - 1) < 1e-8)
    }
  }
})

test('switching a shape scatters and regroups the same instances', () => {
  const count = 128
  const mesh = createParticles('orbit', sampleShape, count)
  mesh.animate('knot', 1, [], .016, 0, false)
  mesh.animate('knot', 1, [], .016, .95, false)
  const inFlight = mesh.instanceMatrix.array.slice()
  mesh.animate('knot', 1, [], .016, 3.4, false)
  const knot = sampleShape('knot', count)
  assert.equal(mesh.count, count)
  mesh.instanceMatrix.array.forEach((value, i) => {
    if (![12, 13, 14].includes(i % 16)) return
    const bead = knot[Math.floor(i / 16)]
    assert.ok(Math.abs(value - bead.point.getComponent(i % 16 - 12)) < 1e-6)
  })
  assert.notDeepEqual(mesh.instanceMatrix.array, inFlight)
})
