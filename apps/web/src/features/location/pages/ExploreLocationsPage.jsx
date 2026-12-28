import { useState } from 'react'
import { AlertCircle, Compass, LocateFixed, MapPin, RotateCcw } from 'lucide-react'
import LocationCard from '../components/LocationCard'
import LocationDetails from '../components/LocationDetails'
import LocationMap from '../components/LazyLocationMap'
import LocationSearch from '../components/LocationSearch'
import { useGeolocation } from '../hooks/useGeolocation'
import { useLocations } from '../hooks/useLocations'
import { getLocationErrorMessage, locationApiAvailability } from '../api/location.api'
import './LocationPages.css'

export default function ExploreLocationsPage() {
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [mapCenter, setMapCenter] = useState(null)
  const [validationMessage, setValidationMessage] = useState('')
  const locationQuery = useLocations(submittedSearch)
  const geolocation = useGeolocation()
  const results = Array.isArray(locationQuery.data) ? locationQuery.data : []

  const submitSearch = (event) => {
    event.preventDefault()
    const value = search.trim()
    if (!value) {
      setValidationMessage('Enter a destination name to search.')
      return
    }
    setValidationMessage('')
    setSubmittedSearch(value)
  }

  const handleMapCenter = (value) => {
    if (value) {
      setSelected(null)
      setMapCenter({ latitude: value.latitude, longitude: value.longitude })
      return
    }
    setSelected(null)
    if (geolocation.position) setMapCenter(geolocation.position)
    else geolocation.locate()
  }

  return (
    <div className="location-page">
      <header className="location-page__intro">
        <div>
          <p className="location-eyebrow"><Compass size={14} /> TREKSYNC DISCOVER</p>
          <h1>Explore destinations</h1>
          <p>Find places for your next trip and see them on the map.</p>
        </div>
        <span className="location-status-pill"><span /> Location catalogue unavailable</span>
      </header>

      <div className="location-explore-grid">
        <aside className="location-results-panel" aria-label="Destination search and results">
          <LocationSearch
            value={search}
            onChange={(value) => { setSearch(value); setValidationMessage('') }}
            onSubmit={submitSearch}
            onClear={() => { setSearch(''); setSubmittedSearch(''); setValidationMessage('') }}
          />
          {validationMessage && <p className="location-inline-error" role="alert">{validationMessage}</p>}

          {submittedSearch && locationQuery.isPending && <div className="location-state location-state--compact" role="status"><span className="location-spinner" /> Searching destinations…</div>}
          {submittedSearch && locationQuery.isError && (
            <div className="location-state location-state--error" role="alert">
              <AlertCircle size={20} />
              <div><strong>Search is unavailable</strong><p>{getLocationErrorMessage(locationQuery.error, 'destinations')}</p><button className="location-text-button" type="button" onClick={() => locationQuery.refetch()}><RotateCcw size={14} /> Try again</button></div>
            </div>
          )}
          {submittedSearch && locationQuery.isSuccess && results.length === 0 && (
            <div className="location-state location-state--compact"><MapPin size={19} /><div><strong>No destinations found</strong><p>Try another destination name.</p></div></div>
          )}
          {results.length > 0 && <div className="location-results-list" aria-label="Destinations">{results.map((item) => <LocationCard key={item.id} location={item} selected={selected?.id === item.id} onSelect={(next) => { setMapCenter(null); setSelected(next) }} />)}</div>}
          {!submittedSearch && (
            <div className="location-unavailable-card">
              <span className="location-unavailable-card__icon"><MapPin size={20} /></span>
              <div><strong>Destination search is not connected yet</strong><p>{locationApiAvailability.reason} No destination catalogue API is implemented, so there are no results to display.</p></div>
            </div>
          )}

          <div className="location-local-privacy">
            <div className="location-local-privacy__copy"><LocateFixed size={17} /><div><strong>See your current area</strong><span>Only shown on this device. Your position is not saved or shared.</span></div></div>
            <button className="location-button location-button--secondary" type="button" onClick={geolocation.locate} disabled={geolocation.status === 'loading'}>
              {geolocation.status === 'loading' ? <span className="location-spinner" /> : <LocateFixed size={16} />}
              {geolocation.status === 'loading' ? 'Locating…' : 'Use my location'}
            </button>
            {geolocation.error && <p className="location-inline-error" role="alert">{geolocation.error}</p>}
            {geolocation.position && !mapCenter && <div className="location-map-consent"><p>Your precise coordinates stay on this device until you choose to send them to OpenStreetMap for map display.</p><button className="location-text-button" type="button" onClick={() => handleMapCenter(geolocation.position)}>Show my location on OpenStreetMap</button></div>}
            {mapCenter && <button className="location-text-button" type="button" onClick={() => setMapCenter(null)}>Clear my location from the map</button>}
          </div>
        </aside>

        <div className="location-explore-map">
          <LocationMap
            title={selected?.name || 'Explore map'}
            location={selected}
            currentPosition={mapCenter}
            locations={results}
            onSelect={(next) => { setMapCenter(null); setSelected(next) }}
            onLocate={handleMapCenter}
            geolocationStatus={geolocation.status}
          />
          {selected && <div className="location-explore-selected"><LocationDetails location={selected} backTo="/location" /></div>}
        </div>
      </div>
    </div>
  )
}
