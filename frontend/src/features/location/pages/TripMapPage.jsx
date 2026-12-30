import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPinned, Radio, Plus, Pencil } from 'lucide-react'
import { useAuthStore } from '../../auth/store/auth.store'
import { getGroupById } from '../../groups/api/groups.api'
import LocationMap from '../components/LazyLocationMap'
import PointEditor from '../components/PointEditor'
import { kinds } from '../utils/location.utils'
import TripMembers from '../components/TripMembers'
import { useLiveTrip } from '../hooks/useLiveTrip'
import { usePointPicker } from '../hooks/usePointPicker'
import './LocationPages.css'
import './LiveTrip.css'

function TripMap({ tripId, token }) {
  const live = useLiveTrip(tripId, token)
  const { map, sharing, clock } = live
  const [people, setPeople] = useState({})
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const [now, setNow] = useState(Date.now)
  const [duration, setDuration] = useState(1800)
  const groupId = map?.groupId

  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), 1000)
    return () => clearInterval(timer)
  }, [clock])

  useEffect(() => {
    if (!groupId) return
    let active = true
    getGroupById(groupId).then(result => {
      const data = result?.data?.data ?? result?.data ?? result
      const members = (data.group ?? data).members ?? []
      if (active) setPeople(Object.fromEntries(members.map(m => [m.userId, m.name || 'Member ' + m.userId.slice(-6)])))
    }).catch(() => { if (active) setPeople({}) })
    return () => { active = false }
  }, [groupId])

  const visibleIds = map?.members.filter(item => Date.parse(item.expiresAt) > now).map(m => m.sessionId).join(',')
  const markers = useMemo(() => {
    if (!map) return []
    const visible = new Set(visibleIds.split(','))
    return [
      ...map.members.filter(m => visible.has(m.sessionId)).map(m => ({
        ...m, id: m.sessionId, tripMarker: true, member: true,
        name: m.userId === map.viewerId ? 'You' : people[m.userId] || 'Member ' + m.userId.slice(-6),
        description: 'Updated ' + new Date(m.observedAt).toLocaleTimeString() + ' · ±' + Math.ceil(m.accuracyM) + ' m',
      })),
      ...map.points.map(p => ({ ...p, tripMarker: true, description: kinds[p.kind] + ' · ' + p.radiusM + ' m radius' })),
    ]
  }, [map, visibleIds, people])
  const own = sharing ?? map?.sessions.find(item => item.userId === map.viewerId && Date.parse(item.expiresAt) > now)
  const remaining = Math.max(0, Math.ceil((Date.parse(own?.expiresAt) - now) / 1000))
  const durations = map ? [...new Set([900, 1800, 3600, map.maxDuration].filter(s => s <= map.maxDuration))] : []
  const chosen = durations.includes(duration) ? duration : durations[0]
  const editPoint = map?.points.find(p => p.id === editing)
  const picker = usePointPicker()
  const picking = map?.canManage && (editing === 'new' || !!editPoint)
  const startEdit = point => { picker.reset(point); setEditing(point?.id ?? 'new') }
  const finishEdit = () => { picker.reset(); setEditing(null); live.refresh() }
  const selectedMarker = markers.find(m => m.id === selected)
  const arrival = map?.arrivals.find(a => now - Date.parse(a.arrivedAt) < 60000 && map.points.some(p => p.id === a.pointId))

  return (
    <main className="location-page trip-map-page">
      <Link className="location-back-link" to={'/trips/' + encodeURIComponent(tripId)}><ArrowLeft size={16} /> Back to trip</Link>
      <header className="location-page__intro location-page__intro--compact">
        <div><p className="location-eyebrow"><MapPinned size={15} /> TRIP MAP</p>
          <h1>Live locations</h1><p>Only current trip participants can see shared positions.</p></div>
      </header>
      {live.error && <div role="alert" className="location-state location-state--error">{live.error}
        <button type="button" className="location-text-button" onClick={live.reconnect}>Try again</button></div>}
      {live.pendingStop && <p role="alert">GPS stopped here. Waiting for the server to confirm the stop.
        <button type="button" className="location-text-button" onClick={() => live.revoke(live.pendingStop)}>Retry stop</button></p>}
      {!map && !live.error && <p role="status">Checking trip access…</p>}
      {map && <div className="live-layout">
        <aside className="live-panel">
          <section className="live-section">
            <h2><Radio size={18} /> Your location</h2>
            {own ? <>
              <p>{own.locating ? 'Finding your position…' : 'Sharing for ' + Math.floor(remaining / 60) + 'm ' + (remaining % 60) + 's more'}</p>
              <button type="button" className="live-stop" onClick={() => sharing ? live.stop() : live.revoke(own.sessionId)}>Stop sharing</button>
            </> : <>
              <p>Keep this page open while sharing. GPS updates may pause when the screen is locked.</p>
              <div className="live-actions">
                <select aria-label="Sharing duration" value={chosen} onChange={e => setDuration(Number(e.target.value))}>
                  {durations.map(seconds => <option key={seconds} value={seconds}>{seconds % 60 ? seconds + ' sec' : seconds / 60 + ' min'}</option>)}
                </select>
                <button type="button" className="live-primary" disabled={!!live.pendingStop}
                  onClick={() => live.start(chosen)}>Share live location</button>
              </div>
            </>}
            {live.notice && <p role="alert">{live.notice}</p>}
          </section>
          <section className="live-section">
            <h2>Sharing now</h2>
            {!markers.some(m => m.member) && <p>No recent positions. Older markers disappear after 30 seconds.</p>}
            {markers.filter(m => m.member).map(m => <button className="live-place" key={m.id}
              onClick={() => setSelected(m.id)}><strong>{m.name}</strong><small>{m.description}</small></button>)}
          </section>
          <section className="live-section">
            <div className="live-row"><h2>Trip points</h2>
              {map.canManage && !picking && <button className="location-text-button" onClick={() => startEdit()}><Plus size={15} /> Add point</button>}
            </div>
            {!map.points.length && <p>No destinations, meeting points or stops yet.</p>}
            {picking && <PointEditor key={editing} tripId={tripId} point={editPoint} done={finishEdit} picker={picker} />}
            {markers.filter(m => !m.member).map(m => (
              <div className="live-row" key={m.id}>
                <button className="live-place" onClick={() => setSelected(m.id)}><strong>{m.name}</strong><small>{m.description}</small></button>
                {map.canManage && !picking && <button aria-label={'Edit ' + m.name} className="location-text-button"
                  onClick={() => startEdit(m)}><Pencil size={15} /></button>}
              </div>
            ))}
          </section>
          {map.canManage && <TripMembers tripId={tripId} people={people} viewerId={map.viewerId} refresh={live.refresh} />}
        </aside>
        <div className="live-map">
          {arrival && <div className="live-arrival" role="status">You arrived at {map.points.find(p => p.id === arrival.pointId)?.name}.</div>}
          <LocationMap title={picking ? 'Tap to place a pin' : 'Trip map'} locations={markers} location={picking ? null : selectedMarker}
            onPick={picking ? picker.pin : undefined} draft={picking ? picker.place : null}
            onLocate={picking ? picker.locate : undefined}
            emptyHint="Shared positions and trip points will appear here."
            onSelect={item => setSelected(item.id)} />
        </div>
      </div>}
    </main>
  )
}

export default function TripMapPage() {
  const { tripId } = useParams()
  const token = useAuthStore(state => state.accessToken)
  const userId = useAuthStore(state => state.user?._id ?? state.user?.id)
  return <TripMap key={tripId + '-' + userId} tripId={tripId} token={token} />
}
