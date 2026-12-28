import { Crosshair, LocateFixed, MapPinned, Minus, Plus } from 'lucide-react'
import { useMap } from 'react-leaflet'
import { isValidCoordinates } from '../utils/location.utils'

export default function MapControls({ activePosition, locations = [], onLocate, locating = false }) {
  const map = useMap()
  const valid = locations.filter((item) => isValidCoordinates(item?.coordinates))

  const fitLocations = () => {
    if (!valid.length) return
    if (valid.length === 1) {
      const point = valid[0].coordinates
      map.setView([point.latitude, point.longitude], 13, { animate: true })
    } else {
      map.fitBounds(valid.map((item) => [item.coordinates.latitude, item.coordinates.longitude]), {
        padding: [42, 42],
        maxZoom: 14,
        animate: true,
      })
    }
  }

  const recenter = () => {
    if (!isValidCoordinates(activePosition)) return
    map.setView([activePosition.latitude, activePosition.longitude], Math.max(map.getZoom(), 12), { animate: true })
  }

  return (
    <div className="location-map-controls" role="group" aria-label="Map controls">
      <button className="location-map-control" type="button" onClick={() => map.zoomIn()} aria-label="Zoom in"><Plus size={18} /></button>
      <button className="location-map-control" type="button" onClick={() => map.zoomOut()} aria-label="Zoom out"><Minus size={18} /></button>
      <span className="location-map-controls__divider" />
      <button className="location-map-control" type="button" onClick={fitLocations} disabled={!valid.length} aria-label="Fit all available locations"><MapPinned size={17} /></button>
      <button className="location-map-control" type="button" onClick={recenter} disabled={!isValidCoordinates(activePosition)} aria-label="Recenter map on selected location"><Crosshair size={17} /></button>
      <button className="location-map-control" type="button" onClick={onLocate} disabled={locating || !onLocate} aria-label="Show my current location on OpenStreetMap"><LocateFixed size={17} /></button>
    </div>
  )
}
