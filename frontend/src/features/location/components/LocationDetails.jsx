import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCoordinates, getLocationTitle } from '../utils/location.utils'

export default function LocationDetails({ location, backTo = '/location' }) {
  const coordinateText = formatCoordinates(location?.coordinates)
  return (
    <section className="location-detail-card" aria-labelledby="location-detail-title">
      <Link className="location-back-link" to={backTo}><ArrowLeft size={16} /> Back</Link>
      <div className="location-detail-card__heading">
        <span className="location-detail-card__icon"><MapPin size={22} /></span>
        <div>
          <p className="location-eyebrow">DESTINATION</p>
          <h2 id="location-detail-title">{location?.name || 'Destination details'}</h2>
          {(location?.region || location?.country) && <p>{[location.region, location.country].filter(Boolean).join(', ')}</p>}
        </div>
      </div>
      {location?.description && <p className="location-detail-card__description">{location.description}</p>}
      {coordinateText && <p className="location-coordinate"><MapPin size={15} /> {coordinateText}</p>}
      {location?.trip?.title && <Link className="location-trip-link" to={`/trips/${encodeURIComponent(location.trip.id)}/map`}><CalendarDays size={16} /> {location.trip.title}</Link>}
      {!location && <p className="location-muted">No destination information is available for this location.</p>}
      {location && !getLocationTitle(location) && <p className="location-muted">A name has not been provided for this destination.</p>}
    </section>
  )
}
