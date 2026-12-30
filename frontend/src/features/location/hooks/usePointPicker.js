import { useEffect, useRef, useState } from 'react'
import { lookupPlaces } from '../api/geocoding.js'
import { isValidCoordinates } from '../utils/location.utils.js'

export function usePointPicker() {
  const request = useRef(null)
  const [place, setPlace] = useState(null)
  const [results, setResults] = useState([])
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  useEffect(() => () => request.current?.abort(), [])

  function reset(point) {
    cancelLookup()
    setPlace(point ? { coordinates: point.coordinates, name: point.name } : null)
  }

  function cancelLookup() {
    request.current?.abort()
    setStatus('')
    setError('')
    setResults([])
  }

  function start(message) {
    cancelLookup()
    request.current = new AbortController()
    setStatus(message)
    return request.current.signal
  }

  async function search(query) {
    if (query.trim().length < 2) return
    const signal = start('Searching…')
    try {
      const matches = await lookupPlaces(query, signal)
      if (signal.aborted) return
      setResults(matches)
      if (!matches.length) setError('No matches. Try a nearby town or a more specific address.')
    } catch (err) {
      if (!signal.aborted) setError(err.name === 'Error' ? err.message : 'Search failed. Try the map or GPS.')
    } finally {
      if (!signal.aborted) setStatus('')
    }
  }

  function choose(result) {
    cancelLookup()
    setPlace(result)
  }

  async function pin(coordinates) {
    if (!isValidCoordinates(coordinates)) return
    const signal = start('Finding the address…')
    setPlace({ coordinates, name: 'Dropped pin' })
    try {
      const [match] = await lookupPlaces(coordinates, signal)
      if (!match) throw new Error('No address')
      // A nearby address describes the pin. Keep the exact position for arrivals.
      if (!signal.aborted) setPlace({ ...match, coordinates })
    } catch {
      if (!signal.aborted) setError('No address available. Your pin is set. You can give it a name.')
    } finally {
      if (!signal.aborted) setStatus('')
    }
  }

  function locate() {
    const signal = start('Finding your location…')
    const fail = err => {
      if (signal.aborted) return
      setError(err?.code === 1 ? 'Allow location access or choose a point on the map.'
        : 'Unable to find your location. Try again or use the map.')
      setStatus('')
    }
    if (!navigator.geolocation) return fail()
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (signal.aborted) return
        const position = { latitude: coords.latitude, longitude: coords.longitude }
        if (!isValidCoordinates(position)) return fail()
        void pin(position)
      }, fail, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 })
    } catch { fail() }
  }

  return { place, results, error, status, reset, cancelLookup, search, choose, pin, locate }
}
