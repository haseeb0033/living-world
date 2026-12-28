import test from 'node:test'
import assert from 'node:assert/strict'
import { places, walk, positionAt, spot, profiles } from '../src/town.js'

test('residents can walk between every pair of destinations', () => {
  assert.equal(profiles.length, 20)
  assert.equal(Object.values(places).filter((p) => p[1] === 'Home').length, 8)
  for (const a of Object.keys(places))
    for (const b of Object.keys(places))
      if (a !== b) {
        for (const id of [0, 2, 10, 19]) {
          const path = walk(a, b, id)
          assert.deepEqual(path[0], spot(a, id))
          assert.deepEqual(path.at(-1), spot(b, id))
          assert(path.flat().every(Number.isFinite))
        }
      }
  assert.deepEqual(
    positionAt(
      {
        start: 0,
        end: 10,
        length: 10,
        path: [
          [0, 0],
          [10, 0],
        ],
      },
      5
    ).slice(0, 2),
    [5, 0]
  )
})
