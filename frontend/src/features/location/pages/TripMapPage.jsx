import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CalendarDays, MapPin, RotateCcw } from 'lucide-react'
import LocationMap from '../components/LazyLocationMap'
import { useTripLocations } from '../hooks/useLocations'
import { isValidCoordinates } from '../utils/location.utils'
import { getLocationErrorMessage } from '../api/location.api'
import './LocationPages.css'

export default function TripMapPage() {
  const { tripId } = useParams()
  const [selectedIndex, setSelectedIndex] = useState(0)
  const query = useTripLocations(tripId)
  const trip = query.data?.trip ?? query.data ?? null
  const rawLocations = trip?.locations ?? trip?.itinerary ?? []
  const locations = Array.isArray(rawLocations) ? rawLocations.filter((item) => isValidCoordinates(item?.coordinates)) : []

  return (
    <div className="location-page trip-map-page">
      <Link className="location-back-link" to="/trips"><ArrowLeft size={16} /> Back to trips</Link>
      <header className="location-page__intro location-page__intro--compact">
        <div><p className="location-eyebrow"><CalendarDays size={14} /> TRIP MAP</p><h1>{trip?.title || 'Trip locations'}</h1><p>See the places included in your itinerary.</p></div>
      </header>
      {query.isPending && <div className="location-state" role="status"><span className="location-spinner" /> Loading trip locations…</div>}
      {query.isError && <div className="location-state location-state--error" role="alert"><AlertCircle size={20} /><div><strong>Trip locations are unavailable</strong><p>{getLocationErrorMessage(query.error, 'trip details')}</p><button className="location-text-button" type="button" onClick={() => query.refetch()}><RotateCcw size={14} /> Try again</button></div></div>}
      {query.isSuccess && locations.length === 0 && <div className="location-state location-state--compact"><MapPin size={19} /><div><strong>No itinerary locations</strong><p>This trip does not currently include locations with valid coordinates.</p></div></div>}
      {query.isSuccess && locations.length > 0 && <div className="trip-map-layout"><aside className="trip-location-list"><h2>Itinerary places</h2>{locations.map((item, index) => <button className={`trip-location-row${selectedIndex === index ? ' is-selected' : ''}`} key={item.id || `${item.name}-${index}`} type="button" aria-pressed={selectedIndex === index} onClick={() => setSelectedIndex(index)}><span>{index + 1}</span><span><strong>{item.name || 'Trip location'}</strong>{item.region && <small>{item.region}</small>}</span></button>)}</aside><div className="trip-map-selected"><LocationMap title={trip?.title || 'Trip map'} locations={locations} location={locations[selectedIndex]} onSelect={(item) => { const index = locations.findIndex((candidate) => (candidate.id ?? candidate._id ?? `${candidate.coordinates.latitude},${candidate.coordinates.longitude}`) === (item.id ?? item._id ?? `${item.coordinates.latitude},${item.coordinates.longitude}`)); if (index >= 0) setSelectedIndex(index) }} /><p className="trip-map-selected__detail"><MapPin size={15} /> Selected: <strong>{locations[selectedIndex]?.name || 'Trip location'}</strong></p></div></div>}
      {!query.isError && !query.isPending && !trip && <p className="location-muted">Trip details have not been loaded.</p>}
    </div>
  )
}
