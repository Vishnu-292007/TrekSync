export const kinds = { destination: 'Destination', meeting_point: 'Meeting point', stop: 'Stop' }

export function isValidCoordinates(value) {
  return Number.isFinite(value?.latitude)
    && Number.isFinite(value?.longitude)
    && value.latitude >= -90
    && value.latitude <= 90
    && value.longitude >= -180
    && value.longitude <= 180
}

export function formatCoordinates(value) {
  if (!isValidCoordinates(value)) return null
  return `${value.latitude.toFixed(5)}, ${value.longitude.toFixed(5)}`
}

export function getLocationTitle(location) {
  return [location?.name, location?.region, location?.country].filter(Boolean).join(', ')
}
