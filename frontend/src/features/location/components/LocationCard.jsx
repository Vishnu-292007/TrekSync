import { ArrowUpRight, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCoordinates, getLocationTitle } from '../utils/location.utils'

export default function LocationCard({ location, selected = false, onSelect }) {
  const coordinates = formatCoordinates(location?.coordinates)
  const title = getLocationTitle(location)
  return (
    <article className={`location-card${selected ? ' is-selected' : ''}`}>
      <button className="location-card__select" type="button" onClick={() => onSelect?.(location)} aria-pressed={selected}>
        <span className="location-card__pin"><MapPin size={18} /></span>
        <span className="location-card__copy">
          <strong>{title || 'Unnamed destination'}</strong>
          {location?.description && <span>{location.description}</span>}
          {coordinates && <small>{coordinates}</small>}
        </span>
      </button>
      {location?.id && <Link className="location-card__details" to={`/location/${encodeURIComponent(location.id)}`} aria-label={`View ${title} details`}><ArrowUpRight size={17} /></Link>}
    </article>
  )
}
