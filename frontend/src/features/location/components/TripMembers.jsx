import { useEffect, useState } from 'react'
import { getParticipants, addParticipant, removeParticipant } from '../api/location.api'

export default function TripMembers({ tripId, people, viewerId, refresh }) {
  const [ids, setIds] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    getParticipants(tripId).then(data => {
      if (active) setIds(data.participantIds)
    }).catch(() => { if (active) setError('Unable to load participants.') })
    return () => { active = false }
  }, [tripId])
  async function toggle(userId, remove) {
    setBusy(true)
    setError('')
    try {
      await (remove ? removeParticipant : addParticipant)(tripId, userId)
      setIds(remove ? ids.filter(id => id !== userId) : [...ids, userId])
      refresh()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update participants.')
    } finally { setBusy(false) }
  }

  const choices = [...new Set([...Object.keys(people), ...(ids ?? [])])].filter(id => id !== viewerId)
  return (
    <details className="live-section">
      <summary>Trip participants</summary>
      <p>Added members can see shared locations on this trip.</p>
      {error && <p role="alert">{error}</p>}
      {ids && !choices.length && <p>No other group members available.</p>}
      {ids && choices.map(id => (
        <div className="live-row" key={id}>
          <span>{people[id] || 'Member ' + id.slice(-6)}</span>
          <button type="button" className="location-text-button" disabled={busy}
            onClick={() => toggle(id, ids.includes(id))}>{ids.includes(id) ? 'Remove' : 'Add to trip'}</button>
        </div>
      ))}
    </details>
  )
}
