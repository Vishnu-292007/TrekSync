import { useState } from 'react'
import { LocateFixed, Search, MapPin } from 'lucide-react'
import { addPoint, changePoint, deletePoint } from '../api/location.api'

import { kinds } from '../utils/location.utils'

export default function PointEditor({ tripId, point, done, picker }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [customName, setCustomName] = useState(point?.name)
  const { place, status, results } = picker
  const name = customName ?? place?.name ?? ''

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (!place || busy || status || !name.trim()) return
    const { coordinates } = place
    const radiusM = Number(form.get('radiusM'))
    const fields = { name: form.get('name'), kind: form.get('kind'), order: Number(form.get('order')) }
    if (radiusM !== point?.radiusM) fields.radiusM = radiusM
    if (point?.coordinates.latitude !== coordinates.latitude || point?.coordinates.longitude !== coordinates.longitude) {
      fields.coordinates = coordinates
    }
    await perform(() => point ? changePoint(tripId, point.id, fields) : addPoint(tripId, fields))
  }

  async function perform(action) {
    setBusy(true)
    try {
      await action()
      done()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save this change.')
    } finally { setBusy(false) }
  }

  return (
    <form className="trip-point-editor" onSubmit={submit}>
      <div className="point-picker">
        <label htmlFor="place-query">Search for a destination or address</label>
        <div className="point-search">
          <input id="place-query" type="search" maxLength={200} placeholder="Town, trail or street"
            value={query} onChange={event => { picker.cancelLookup(); setQuery(event.target.value) }}
            onKeyDown={event => {
              if (event.key === 'Enter') { event.preventDefault(); picker.search(query) }
            }} />
          <button type="button" className="live-primary" aria-label="Search places" disabled={busy || query.trim().length < 2 || !!status}
            onClick={() => picker.search(query)}><Search size={17} /></button>
        </div>
        {results.length > 0 && <ul aria-label="Search results">
          {results.map((item, index) => <li key={index}>
            <button type="button" onClick={() => { picker.choose(item); setQuery('') }}>{item.address}</button>
          </li>)}
        </ul>}
        <div className="live-actions">
          <button className="location-text-button" type="button" onClick={picker.locate} disabled={busy || !!status}>
            <LocateFixed size={16} /> Use current location
          </button>
          <span>or tap the map</span>
        </div>
        <small>Photon looks up searches and selected pins, including GPS. © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></small>
        {status && <p role="status">{status}</p>}
        {picker.error && <p role="alert">{picker.error}</p>}
        {place && <div className="point-chosen" role="status"><MapPin size={16} />{place.address || place.name}</div>}
      </div>
      <label>Name<input name="name" required maxLength={100} value={name}
        onChange={event => setCustomName(event.target.value)} placeholder="Trail entrance" /></label>
      <label>Type<select name="kind" defaultValue={point?.kind}>
        {Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Arrival radius (m)<input type="number" min="1" max="5000" required name="radiusM" defaultValue={point?.radiusM ?? 100} /></label>
      <label>Order<input type="number" min="0" max="10000" required name="order" defaultValue={point?.order ?? 0} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="live-actions">
        <button className="live-primary" type="submit" disabled={busy || !!status || !place || !name.trim()}>Save point</button>
        <button className="location-text-button" type="button" onClick={done} disabled={busy}>Cancel</button>
        {point && <button className="location-text-button" type="button" disabled={busy} onClick={() => {
          if (window.confirm('Remove this point from the trip?')) perform(() => deletePoint(tripId, point.id))
        }}>Delete</button>}
      </div>
    </form>
  )
}
