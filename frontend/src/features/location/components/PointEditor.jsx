import { useState } from 'react'
import { addPoint, changePoint, deletePoint } from '../api/location.api'

import { kinds } from '../utils/location.utils'

export default function PointEditor({ tripId, point, done }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const coordinates = { latitude: Number(form.get('latitude')), longitude: Number(form.get('longitude')) }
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
      <label>Name<input name="name" required maxLength={100} defaultValue={point?.name} placeholder="Trail entrance" /></label>
      <label>Type<select name="kind" defaultValue={point?.kind}>
        {Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Latitude<input type="number" required min="-90" max="90" step="any" name="latitude" defaultValue={point?.coordinates.latitude} /></label>
      <label>Longitude<input type="number" required min="-180" max="180" step="any" name="longitude" defaultValue={point?.coordinates.longitude} /></label>
      <label>Arrival radius (m)<input type="number" min="1" max="5000" required name="radiusM" defaultValue={point?.radiusM ?? 100} /></label>
      <label>Order<input type="number" min="0" max="10000" required name="order" defaultValue={point?.order ?? 0} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="live-actions">
        <button className="live-primary" type="submit" disabled={busy}>Save point</button>
        <button className="location-text-button" type="button" onClick={done} disabled={busy}>Cancel</button>
        {point && <button className="location-text-button" type="button" disabled={busy} onClick={() => {
          if (window.confirm('Remove this point from the trip?')) perform(() => deletePoint(tripId, point.id))
        }}>Delete</button>}
      </div>
    </form>
  )
}
