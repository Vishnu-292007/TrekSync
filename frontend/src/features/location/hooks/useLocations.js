import { useQuery } from '@tanstack/react-query'
import {
  getLocationDetails,
  getTripLocations,
  searchLocations,
} from '../api/location.api'

const locationKeys = {
  search: (query) => ['locations', 'search', query.trim()],
  detail: (locationId) => ['locations', 'detail', locationId],
  trip: (tripId) => ['locations', 'trip', tripId],
}

export function useLocations(query) {
  return useQuery({
    queryKey: locationKeys.search(query),
    queryFn: () => searchLocations(query),
    enabled: Boolean(query.trim()),
    retry: false,
    staleTime: 60_000,
  })
}

export function useLocationDetails(locationId) {
  return useQuery({
    queryKey: locationKeys.detail(locationId),
    queryFn: () => getLocationDetails(locationId),
    enabled: Boolean(locationId),
    retry: false,
  })
}

export function useTripLocations(tripId) {
  return useQuery({
    queryKey: locationKeys.trip(tripId),
    queryFn: () => getTripLocations(tripId),
    enabled: Boolean(tripId),
    retry: false,
  })
}
