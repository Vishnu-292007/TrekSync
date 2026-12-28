/**
 * Location Service has no implementation or APISIX route in this repository.
 * Keep this boundary explicit so a future integration can add verified paths
 * here without leaking endpoint assumptions into UI components.
 */
export class LocationServiceUnavailableError extends Error {
  constructor(message = 'Location Service is not available through the application gateway yet.') {
    super(message)
    this.name = 'LocationServiceUnavailableError'
    this.status = 503
  }
}

export const locationApiAvailability = Object.freeze({
  available: false,
  reason: 'No Location Service routes are configured in APISIX.',
})

export function getLocationErrorMessage(error, resource = 'location data') {
  const status = error?.response?.status ?? error?.status
  if (error?.name === 'LocationServiceUnavailableError') return error.message
  if (status === 401) return 'Your session has expired. Sign in again to view this information.'
  if (status === 403) return `You do not have permission to view this ${resource}.`
  if (status === 404) return 'This destination or trip could not be found.'
  if (status === 500) return 'The service encountered a problem. Please try again shortly.'
  if ([502, 503, 504].includes(status)) return 'This service is currently unavailable through the gateway. Please try again later.'
  if (error?.request && !error?.response) return 'The service could not be reached. Check your connection and try again.'
  return error?.message || 'The requested location information is unavailable.'
}

export async function searchLocations() {
  throw new LocationServiceUnavailableError()
}

export async function getLocationDetails() {
  throw new LocationServiceUnavailableError()
}

export async function getTripLocations() {
  throw new LocationServiceUnavailableError(
    'Trip locations are unavailable because the Trip Service is not routed through APISIX and no itinerary location API is configured.',
  )
}
