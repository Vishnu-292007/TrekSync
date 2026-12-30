import api from '../../../lib/axios.js'

export class LocationServiceUnavailableError extends Error {
  constructor(message = 'Destination search is unavailable. Open a trip to see its shared locations.') {
    super(message)
    this.name = 'LocationServiceUnavailableError'
    this.status = 503
  }
}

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

const tripPath = id => '/api/v1/trips/' + encodeURIComponent(id)
const sessionPath = id => '/api/v1/location-sessions/' + encodeURIComponent(id)
const data = response => response.data.data

export const getTripLocations = (id, signal) => api.get(tripPath(id) + '/locations', { signal }).then(data)
export const startSharing = (id, body) => api.post(tripPath(id) + '/location-sessions', body).then(data)
export const sendFix = (id, body) => api.post(sessionPath(id) + '/update', body).then(data)
export const addPoint = (id, body) => api.post(tripPath(id) + '/location-points', body).then(data)
export const changePoint = (id, pointId, body) => api.patch(tripPath(id) + '/location-points/' + pointId, body).then(data)
export const deletePoint = (id, pointId) => api.delete(tripPath(id) + '/location-points/' + pointId)
export const getParticipants = id => api.get(tripPath(id) + '/participants').then(data)
export const addParticipant = (id, userId) => api.post(tripPath(id) + '/participants', { userId })
export const removeParticipant = (id, userId) => api.delete(tripPath(id) + '/participants/' + encodeURIComponent(userId))

// Keep the original identity during logout and let the request finish on page exit.
export async function stopSharing(sessionId, token) {
  const response = await fetch(sessionPath(sessionId) + '/stop', {
    method: 'POST', keepalive: true, headers: { Authorization: 'Bearer ' + token },
  })
  if (!response.ok) throw new Error('Stop not confirmed')
}
