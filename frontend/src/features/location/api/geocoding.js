import { isValidCoordinates } from '../utils/location.utils.js'

const demo = 'https://photon.komoot.io'
let nextDemoLookup = 0

export function photonEndpoint({ VITE_PHOTON_URL, DEV } = {}) {
  const url = VITE_PHOTON_URL?.trim() || (DEV ? demo : '')
  if (!url || !URL.canParse(url)) return null
  const base = new URL(url)
  if (base.protocol !== 'https:' && !(DEV && base.protocol === 'http:')) return null
  if (!DEV && base.hostname === 'photon.komoot.io') return null
  return base.href.replace(/\/+$/, '')
}

export function placeFromFeature(feature) {
  const [longitude, latitude] = feature?.geometry?.coordinates ?? []
  const coordinates = { latitude, longitude }
  if (!isValidCoordinates(coordinates)) return null
  const p = feature.properties ?? {}
  const street = [p.housenumber, p.street].filter(Boolean).join(' ')
  const parts = [...new Set([p.name, street, p.district, p.city, p.state, p.postcode, p.country]
    .filter(value => typeof value === 'string' && value.trim()))]
  if (!parts.length) return null
  return { coordinates, name: parts[0].slice(0, 100), address: parts.join(', ') }
}

// Never pass the TrekSync bearer token or a trip URL to the geocoder.
export async function lookupPlaces(input, signal, base = photonEndpoint(import.meta.env)) {
  if (!base) throw new Error('Place lookup is not configured. Select a point on the map or use GPS.')
  const search = typeof input === 'string'
  // Collapse rapid pin adjustments and space occasional demo lookups per tab.
  const delay = Math.max(search ? 0 : 350, base === demo ? nextDemoLookup - Date.now() : 0)
  if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay))
  signal.throwIfAborted()
  if (base === demo) nextDemoLookup = Date.now() + 1000
  const url = new URL(base + (search ? '/api/' : '/reverse'))
  url.search = new URLSearchParams(search
    ? { q: input.trim(), limit: 5 }
    : { lat: input.latitude, lon: input.longitude, limit: 1 })
  const response = await fetch(url, {
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  })
  if (response.status === 429) throw new Error('Too many lookups. Wait a moment and try again.')
  if (!response.ok) throw new Error('Place lookup is unavailable. Try the map or GPS.')
  const data = await response.json()
  return data.features.map(placeFromFeature).filter(Boolean)
}
