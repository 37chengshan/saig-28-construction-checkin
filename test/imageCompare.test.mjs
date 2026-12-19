import assert from 'node:assert/strict'
import test from 'node:test'
import { compareSamples } from '../src/lib/imageCompare.mjs'

function gray(level) {
  return [level, level, level, 255]
}

test('alpha alone does not count as a visible color change', () => {
  const a = gray(80)
  assert.equal(compareSamples(a, [80, 80, 80, 0]).status, 'match')
})

test('only differences above 42 count as changed pixels', () => {
  const result = compareSamples([...gray(0), ...gray(0)], [...gray(42), ...gray(43)])
  assert.equal(result.changedRatio, 0.5)
})

test('a local difference needs review before it reaches the mismatch threshold', () => {
  const reference = Array(20).fill(gray(0)).flat()
  const compare = n => compareSamples(reference, [...Array(n).fill(gray(45)).flat(), ...reference.slice(n * 4)])
  assert.equal(compare(3).status, 'match')
  assert.equal(compare(4).status, 'review')
  assert.equal(compare(7).status, 'mismatch')
})
