import { useCallback, useState } from 'react'

const messages = {
  unsupported: 'This browser does not support location access.',
  denied: 'Location permission was denied. You can enable it in browser settings and try again.',
  unavailable: 'Your current location could not be determined. Check your connection or device settings.',
  timeout: 'Location lookup took too long. Try again when your signal is stronger.',
  unknown: 'Your location could not be determined. Please try again.',
}

export function useGeolocation() {
  const [position, setPosition] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus('error')
      setError(messages.unsupported)
      return
    }

    setStatus('loading')
    setError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ latitude: coords.latitude, longitude: coords.longitude })
        setStatus('success')
      },
      (geolocationError) => {
        const reason = geolocationError.code === 1
          ? 'denied'
          : geolocationError.code === 2
            ? 'unavailable'
            : geolocationError.code === 3
              ? 'timeout'
              : 'unknown'
        setStatus('error')
        setError(messages[reason])
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 30_000 },
    )
  }, [])

  return { position, status, error, locate }
}
