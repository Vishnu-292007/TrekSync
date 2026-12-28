import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCoordinates, getLocationTitle, isValidCoordinates } from './location.utils.js'

test('validates geographic coordinate ranges and rejects non-numeric values', () => {
  assert.equal(isValidCoordinates({ latitude: 90, longitude: -180 }), true)
  assert.equal(isValidCoordinates({ latitude: -91, longitude: 0 }), false)
  assert.equal(isValidCoordinates({ latitude: 0, longitude: 181 }), false)
  assert.equal(isValidCoordinates({ latitude: '12', longitude: 5 }), false)
})

test('formats coordinates only when values are valid', () => {
  assert.equal(formatCoordinates({ latitude: 12.345678, longitude: -45.678912 }), '12.34568, -45.67891')
  assert.equal(formatCoordinates({ latitude: 100, longitude: 0 }), null)
})

test('formats only the destination fields that were provided', () => {
  assert.equal(getLocationTitle({ name: 'Provided name', region: 'Provided region' }), 'Provided name, Provided region')
  assert.equal(getLocationTitle({ country: 'Provided country' }), 'Provided country')
  assert.equal(getLocationTitle({}), '')
})
