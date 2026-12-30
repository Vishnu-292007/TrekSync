import test from 'node:test'
import assert from 'node:assert/strict'
import { lookupPlaces, photonEndpoint, placeFromFeature } from './geocoding.js'

const feature = {
  geometry: { coordinates: [80.27, 13.08] },
  properties: { name: 'Central', street: 'Station Rd', city: 'Chennai', country: 'India' },
}

test('Photon labels and GeoJSON coordinate order are safe for the trip API', () => {
  assert.deepEqual(placeFromFeature(feature), {
    name: 'Central', address: 'Central, Station Rd, Chennai, India',
    coordinates: { latitude: 13.08, longitude: 80.27 },
  })
  assert.equal(placeFromFeature({ ...feature, geometry: { coordinates: [181, 10] } }), null)
  assert.equal(placeFromFeature({}), null)
})

test('the Photon demo is never a production default', () => {
  assert.equal(photonEndpoint({ DEV: true }), 'https://photon.komoot.io')
  assert.equal(photonEndpoint({ DEV: false }), null)
  assert.equal(photonEndpoint({ VITE_PHOTON_URL: 'https://photon.komoot.io/' }), null)
  assert.equal(photonEndpoint({ VITE_PHOTON_URL: 'https://geo.example.org/photon/' }), 'https://geo.example.org/photon')
})

test('search and reverse lookups send only the necessary fields without credentials', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url)
    assert.equal(options.credentials, 'omit')
    assert.equal(options.referrerPolicy, 'no-referrer')
    return Response.json({ features: [feature, {}] })
  })
  const signal = new AbortController().signal
  const base = 'https://geo.example.org'
  const matches = await lookupPlaces(' Station & Park ', signal, base)
  assert.equal(matches.length, 1)
  assert.equal(calls[0].searchParams.get('q'), 'Station & Park')
  await lookupPlaces({ latitude: 0, longitude: -10 }, signal, base)
  assert.equal(calls[1].pathname, '/reverse')
  assert.equal(calls[1].search, '?lat=0&lon=-10&limit=1')
})

test('rate limits return a retryable error', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }))
  await assert.rejects(lookupPlaces('park', new AbortController().signal, 'https://example.org'), /Wait/)
})

test('a superseded pin never sends a reverse lookup', async t => {
  const fetch = t.mock.method(globalThis, 'fetch')
  const controller = new AbortController()
  const result = lookupPlaces({ latitude: 1, longitude: 2 }, controller.signal, 'https://geo.example.org')
  controller.abort()
  await assert.rejects(result, { name: 'AbortError' })
  assert.equal(fetch.mock.callCount(), 0)
})
