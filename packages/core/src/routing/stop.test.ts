// @ts-nocheck -- written in the same untyped style as the routing tests it sits beside.
import assert from './assertions.test.ts'
import { test } from 'vitest'
import { compileGraph, countsAt, SHOULD_STOP_EVERY } from './engine.ts'
import { bidirectional, compileReverse } from './bidirectional.ts'
import { multisource } from './multisource.ts'

const endpoint = node => ({ node, name: String(node), lon: 0, lat: 0, snapMetres: 0 })
// A 40 by 40 grid of two-way roads about 100 m long and 55 m apart in plan, so the planar bound is loose and
// every search, A* included, settles well over SHOULD_STOP_EVERY nodes.
const side = 40, n = side * side
const edges = []
for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
  const u = y * side + x
  if (x + 1 < side) edges.push([u, u + 1, 10_000 + (u * 7) % 1300])
  if (y + 1 < side) edges.push([u, u + side, 10_000 + (u * 11) % 1700])
}
const g = compileGraph({ xy: Int32Array.from({ length: n * 2 }, (_, i) => (i % 2 ? Math.floor(i / 2 / side) : (i / 2) % side) * 50), from: Uint32Array.from(edges, e => e[0]), to: Uint32Array.from(edges, e => e[1]), length: Uint32Array.from(edges, e => e[2]), direction: new Uint8Array(edges.length).fill(1), category: new Uint8Array(edges.length) })
const reverse = compileReverse(g)
const counter = (answer = () => false) => { const asked = []; return { asked, shouldStop: () => { asked.push(true); return answer(asked.length) } } }
const sources = [endpoint(0), endpoint(n - 1), endpoint(side * 20 + 20)]

for (const guided of [false, true]) {
  const name = guided ? 'bidirectional A*' : 'bidirectional Dijkstra'
  test(`${name}: a shouldStop that never says yes changes nothing and is asked once per ${SHOULD_STOP_EVERY} settled nodes`, () => {
    const plain = bidirectional(g, reverse, endpoint(0), endpoint(n - 1), 0, guided)
    const control = counter()
    const watched = bidirectional(g, reverse, endpoint(0), endpoint(n - 1), 0, guided, false, control)
    assert.ok(plain.exploredNodes > 2 * SHOULD_STOP_EVERY)
    assert.equal(watched.routeMetres, plain.routeMetres)
    assert.deepEqual(Array.from(watched.trace), Array.from(plain.trace))
    assert.deepEqual(Array.from(watched.routeEdges), Array.from(plain.routeEdges))
    assert.equal(watched.stopped, undefined)
    assert.equal(control.asked.length, Math.floor((plain.exploredNodes - 1) / SHOULD_STOP_EVERY))
  })

  test(`${name}: a shouldStop that says yes ends the search at once with a partial trace and no route`, () => {
    const control = counter(asked => asked === 2)
    const r = bidirectional(g, reverse, endpoint(0), endpoint(n - 1), 0, guided, false, control)
    assert.equal(r.stopped, true)
    assert.equal(control.asked.length, 2)
    assert.equal(r.exploredNodes, 2 * SHOULD_STOP_EVERY)
    assert.equal(r.routeMetres, null)
    assert.equal(r.routeNodes.length, 0); assert.equal(r.routeEdges.length, 0)
    assert.deepEqual(countsAt(r, 1), [r.exploredNodes, r.examinedArcs, r.improvements])
  })
}

test('territories: a shouldStop that never says yes changes nothing', () => {
  const plain = multisource(g, sources)
  const control = counter()
  const watched = multisource(g, sources, 0, control)
  assert.equal(plain.exploredNodes, n)
  assert.deepEqual(Array.from(watched.trace), Array.from(plain.trace))
  assert.deepEqual(watched.territories, plain.territories)
  assert.equal(watched.stopped, undefined)
  assert.equal(control.asked.length, Math.floor((n - 1) / SHOULD_STOP_EVERY))
})

test('territories: a shouldStop that says yes ends the search at once with a partial trace', () => {
  const control = counter(() => true)
  const r = multisource(g, sources, 0, control)
  assert.equal(r.stopped, true)
  assert.equal(control.asked.length, 1)
  assert.equal(r.exploredNodes, SHOULD_STOP_EVERY)
  assert.equal(r.territories.sourceNodes.reduce((a, b) => a + b), SHOULD_STOP_EVERY)
  assert.deepEqual(countsAt(r, 1), [r.exploredNodes, r.examinedArcs, r.improvements])
})
