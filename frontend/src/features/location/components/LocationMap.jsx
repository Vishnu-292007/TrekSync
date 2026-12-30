import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { divIcon } from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvent } from 'react-leaflet'
import { AlertTriangle, MapPin, RotateCcw } from 'lucide-react'
import MapControls from './MapControls'
import { formatCoordinates, isValidCoordinates } from '../utils/location.utils'
import 'leaflet/dist/leaflet.css'

function PinPicker({ onPick, draft }) {
  const map = useMapEvent('click', event => {
    if (event.originalEvent.target.closest('.location-map-controls, .leaflet-control, .leaflet-popup')) return
    const { lat, lng } = event.latlng.wrap()
    onPick({ latitude: lat, longitude: lng })
  })
  const coordinates = draft?.coordinates
  const icon = useMemo(() => locationIcon(true), [])
  useEffect(() => {
    if (!coordinates) return
    const position = [coordinates.latitude, coordinates.longitude]
    if (!map.getBounds().contains(position) || map.getZoom() < 12) {
      map.setView(position, Math.max(map.getZoom(), 15))
    }
  }, [coordinates, map])
  return coordinates && <Marker position={[coordinates.latitude, coordinates.longitude]}
    icon={icon} zIndexOffset={2000} interactive={false} alt="Selected trip point" />
}

function MapViewport({ locations, selected, currentPosition, picking }) {
  const map = useMap()
  const initialFitDone = useRef(false)
  const validLocations = useMemo(() => locations.filter((item) => isValidCoordinates(item?.coordinates)), [locations])
  const boundsKey = validLocations
    .map((item) => `${item.coordinates.latitude},${item.coordinates.longitude}`)
    .join('|')

  // Leaflet must recalculate its viewport when the responsive panel changes size.
  useEffect(() => {
    const container = map.getContainer()
    if (!globalThis.ResizeObserver) return undefined
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false, debounceMoveend: true }))
    observer.observe(container)
    return () => observer.disconnect()
  }, [map])

  const selectedPoint = isValidCoordinates(selected?.coordinates) ? selected.coordinates : null
  const userPoint = isValidCoordinates(currentPosition) ? currentPosition : null
  useEffect(() => {
    if (picking) return
    if (userPoint) {
      map.setView([userPoint.latitude, userPoint.longitude], Math.max(map.getZoom(), 13), { animate: true })
      return
    }
    if (!initialFitDone.current && validLocations.length) {
      initialFitDone.current = true
      if (validLocations.length > 1) {
        map.fitBounds(validLocations.map((item) => [item.coordinates.latitude, item.coordinates.longitude]), { padding: [40, 40], maxZoom: 13 })
      } else {
        const point = validLocations[0].coordinates
        map.setView([point.latitude, point.longitude], 12)
      }
      return
    }
    if (selectedPoint) {
      map.setView([selectedPoint.latitude, selectedPoint.longitude], Math.max(map.getZoom(), 12), { animate: true })
      return
    }
    if (validLocations.length > 1) {
      map.fitBounds(validLocations.map((item) => [item.coordinates.latitude, item.coordinates.longitude]), { padding: [40, 40], maxZoom: 13 })
    } else if (validLocations.length === 1) {
      const point = validLocations[0].coordinates
      map.setView([point.latitude, point.longitude], 12)
    }
  }, [map, boundsKey, validLocations, selectedPoint, userPoint, picking])

  return null
}

function locationIcon(selected, current = false, member = false) {
  return divIcon({
    className: `treksync-marker${selected ? ' is-selected' : ''}${current ? ' is-current' : ''}${member ? ' is-member' : ''}`,
    html: '<span class="treksync-marker__dot" aria-hidden="true"></span>',
    iconSize: [34, 42],
    iconAnchor: [17, 38],
    popupAnchor: [0, -34],
  })
}

function CurrentPositionMarker({ position }) {
  const icon = useMemo(() => locationIcon(false, true), [])
  return (
    <Marker position={[position.latitude, position.longitude]} icon={icon} title="Your current location" alt="Your current location" keyboard>
      <Popup><div className="treksync-marker-popup__content" role="group" aria-label="Current location information"><strong>Your current location</strong><p>Displayed on the map after your explicit location-sharing action.</p></div></Popup>
    </Marker>
  )
}

function DestinationMarker({ location, selected, onSelect }) {
  const { latitude, longitude } = location.coordinates
  const id = location.id ?? location._id
  const title = [location.name, location.region, location.country].filter(Boolean).join(', ') || 'Destination'
  const icon = useMemo(() => locationIcon(selected, false, location.member), [selected, location.member])

  return (
    <Marker
      position={[latitude, longitude]}
      icon={icon}
      title={title}
      alt={`Map marker for ${title}`}
      keyboard
      eventHandlers={{ click: () => onSelect?.(location) }}
      zIndexOffset={selected ? 1000 : 0}
    >
      <Popup autoPan className="treksync-marker-popup">
        <div className="treksync-marker-popup__content" role="group" aria-label={`${title} destination information`}>
          <strong>{title}</strong>
          {location.description && <p>{location.description}</p>}
          <small>{formatCoordinates(location.coordinates)}</small>
          {id && !location.tripMarker && <Link to={`/location/${encodeURIComponent(id)}`}>View destination details</Link>}
        </div>
      </Popup>
    </Marker>
  )
}

export default function LocationMap({
  location,
  onPick,
  draft,
  currentPosition,
  onLocate,
  onSelect,
  geolocationStatus = 'idle',
  locations = [],
  emptyHint = 'Search for destinations or choose a location on this device to view an interactive map.',
  title = 'Location map',
}) {
  const [tileStatus, setTileStatus] = useState('loading')
  const [tileRetry, setTileRetry] = useState(0)
  const selected = location && isValidCoordinates(location.coordinates) ? location : null
  const validLocations = useMemo(() => locations.filter((item) => isValidCoordinates(item?.coordinates)), [locations])
  const markerLocations = useMemo(() => {
    if (!selected) return validLocations
    const exists = validLocations.some((item) => item.coordinates.latitude === selected.coordinates.latitude
      && item.coordinates.longitude === selected.coordinates.longitude)
    return exists ? validLocations : [...validLocations, selected]
  }, [selected, validLocations])
  const activePosition = draft?.coordinates ?? selected?.coordinates
    ?? (isValidCoordinates(currentPosition) ? currentPosition : null)
    ?? validLocations[0]?.coordinates
  const selectedKey = selected?.id ?? selected?._id
    ?? (selected ? `${selected.coordinates.latitude},${selected.coordinates.longitude}` : null)
  const center = activePosition ? [activePosition.latitude, activePosition.longitude] : onPick ? [20, 0] : null

  const tileEvents = useMemo(() => ({
    loading: () => setTileStatus('loading'),
    load: () => setTileStatus('ready'),
    tileerror: () => setTileStatus('error'),
  }), [])

  const retryTiles = () => {
    setTileStatus('loading')
    setTileRetry((attempt) => attempt + 1)
  }

  return (
    <section className="location-map" aria-label={title}>
      <div className="location-map__topline">
        <div><p className="location-eyebrow">MAP VIEW</p><h2>{title}</h2></div>
        {center && <span className={`location-map__status is-${tileStatus}`} role="status">
          <span />
          {tileStatus === 'ready' ? 'Map ready' : tileStatus === 'error' ? 'Map tiles unavailable' : 'Loading map'}
        </span>}
      </div>
      <div className="location-map__canvas">
        {center ? (
          <>
            <MapContainer
              className={'location-map__leaflet' + (onPick ? ' is-picking' : '')}
              center={center}
              zoom={!activePosition ? 2 : validLocations.length > 1 ? 6 : 12}
              scrollWheelZoom
              keyboard
              zoomControl={false}
              attributionControl
              preferCanvas={false}
            >
              <MapViewport
                picking={!!onPick}
                locations={markerLocations}
                selected={selected}
                currentPosition={currentPosition}
              />
              {onPick && <PinPicker onPick={onPick} draft={draft} />}
              <TileLayer
                key={tileRetry}
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
                eventHandlers={tileEvents}
              />
              {markerLocations.map((item, index) => {
                const id = item.id ?? item._id ?? `${item.coordinates.latitude},${item.coordinates.longitude}`
                const itemKey = item.id ?? item._id ?? `${item.coordinates.latitude},${item.coordinates.longitude}`
                return <DestinationMarker
                  key={`${id}-${index}`}
                  location={item}
                  selected={Boolean(selectedKey && itemKey === selectedKey)}
                  onSelect={onSelect}
                />
              })}
              {currentPosition && isValidCoordinates(currentPosition) && <CurrentPositionMarker position={currentPosition} />}
              <MapControls
                activePosition={activePosition}
                locations={markerLocations}
                onLocate={onLocate}
                locating={geolocationStatus === 'loading'}
              />
            </MapContainer>
            {tileStatus === 'error' && <div className="location-map__tile-error" role="alert">
              <AlertTriangle size={17} />
              <span>Some map tiles could not be loaded.</span>
              <button className="location-text-button" type="button" onClick={retryTiles}><RotateCcw size={14} /> Retry</button>
            </div>}
            {tileStatus === 'loading' && <div className="location-map__tile-loading" role="status"><span className="location-spinner" /> Loading map tiles…</div>}
          </>
        ) : (
          <div className="location-map__empty" role="status">
            <div className="location-map__empty-icon"><MapPin size={25} /></div>
            <strong>No map positions available</strong>
            <span>{emptyHint}</span>
          </div>
        )}
      </div>
      <div className="location-map__attribution">OpenStreetMap standard tiles are community infrastructure and may be rate-limited. Review the <a href="https://operations.osmfoundation.org/policies/tiles/" target="_blank" rel="noreferrer">tile usage policy</a> before production or high-volume use.</div>
    </section>
  )
}
