import assert from 'node:assert/strict'
import test from 'node:test'
import { getLocationErrorMessage, LocationServiceUnavailableError } from './location.api.js'

test('maps common gateway and authorization failures to useful messages', () => {
  assert.match(getLocationErrorMessage({ response: { status: 401 } }), /session has expired/i)
  assert.match(getLocationErrorMessage({ response: { status: 403 } }, 'trip details'), /permission/i)
  assert.match(getLocationErrorMessage({ response: { status: 404 } }), /could not be found/i)
  assert.match(getLocationErrorMessage({ response: { status: 500 } }), /encountered a problem/i)
  assert.match(getLocationErrorMessage({ response: { status: 503 } }), /unavailable through the gateway/i)
})

test('keeps the explicit unavailable reason when a service route is not configured', () => {
  const error = new LocationServiceUnavailableError('Trip route is missing.')
  assert.equal(getLocationErrorMessage(error), 'Trip route is missing.')
})
