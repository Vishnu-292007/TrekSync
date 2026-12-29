import { useQuery } from '@tanstack/react-query'
import {
  getLocationDetails,
  searchLocations,
} from '../api/location.api'

const locationKeys = {
  search: (query) => ['locations', 'search', query.trim()],
  detail: (locationId) => ['locations', 'detail', locationId],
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
