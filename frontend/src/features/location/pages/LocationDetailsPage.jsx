import { Link, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, MapPin, RotateCcw } from 'lucide-react'
import LocationDetails from '../components/LocationDetails'
import LocationMap from '../components/LazyLocationMap'
import { useLocationDetails } from '../hooks/useLocations'
import { getLocationErrorMessage } from '../api/location.api'
import './LocationPages.css'

export default function LocationDetailsPage() {
  const { locationId } = useParams()
  const query = useLocationDetails(locationId)
  const location = query.data?.location ?? query.data ?? null
  const coordinates = location?.coordinates

  return (
    <div className="location-page location-details-page">
      <Link className="location-back-link" to="/location"><ArrowLeft size={16} /> Explore destinations</Link>
      <header className="location-page__intro location-page__intro--compact">
        <div><p className="location-eyebrow"><MapPin size={14} /> DESTINATION DETAILS</p><h1>{location?.name || 'Location details'}</h1><p>Information provided by the TrekSync Location Service.</p></div>
      </header>
      {query.isPending && <div className="location-state" role="status"><span className="location-spinner" /> Loading destination…</div>}
      {query.isError && <div className="location-state location-state--error" role="alert"><AlertCircle size={20} /><div><strong>Destination details are unavailable</strong><p>{getLocationErrorMessage(query.error, 'destination details')}</p><button className="location-text-button" type="button" onClick={() => query.refetch()}><RotateCcw size={14} /> Try again</button></div></div>}
      {query.isSuccess && !location && <div className="location-state"><MapPin size={20} /><div><strong>Destination not found</strong><p>No destination details were returned for this location.</p></div></div>}
      {location && <div className="location-details-grid"><LocationDetails location={location} /><LocationMap title={location.name || 'Destination map'} location={{ ...location, coordinates }} /></div>}
    </div>
  )
}
