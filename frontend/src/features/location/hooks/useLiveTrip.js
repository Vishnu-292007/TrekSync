import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { getLocationErrorMessage, getTripLocations, startSharing, sendFix, stopSharing } from '../api/location.api'
import { watchTrip } from '../utils/liveSharing'

export function useLiveTrip(tripId, token) {
  const [map, setMap] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sharing, setSharing] = useState(null)
  const [retry, setRetry] = useState(0)
  const [pendingStop, setPendingStop] = useState(null)
  const stopWatch = useRef(null)
  const activeId = useRef(null)
  const reload = useRef(null)
  const clockOffset = useRef(0)
  const clock = useCallback(() => Date.now() + clockOffset.current, [])

  const revoke = useCallback(async sessionId => {
    try {
      await stopSharing(sessionId, token)
      setPendingStop(previous => previous === sessionId ? null : previous)
      reload.current?.()
    } catch {
      setPendingStop(sessionId)
    }
  }, [token])

  const stop = useCallback(() => {
    stopWatch.current?.()
    stopWatch.current = null
    activeId.current = null
    setSharing(null)
  }, [])

  useEffect(() => {
    if (!pendingStop) return
    const retryStop = () => revoke(pendingStop)
    window.addEventListener('online', retryStop)
    const timer = setInterval(retryStop, 10000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', retryStop)
    }
  }, [pendingStop, revoke])

  useEffect(() => {
    let disposed = false
    let subscribed = false
    let pending = false
    let request
    const socket = io('/location', {
      path: '/location/socket.io', auth: { token }, autoConnect: false,
    })

    function clear(message) {
      subscribed = false
      request?.abort()
      request = null
      if (disposed) return
      stop()
      setMap(null)
      setError(message)
    }

    async function refresh() {
      if (!subscribed || disposed) return
      if (request) { pending = true; return }
      const controller = new AbortController()
      const sharingAtRequest = activeId.current
      request = controller
      try {
        const snapshot = await getTripLocations(tripId, controller.signal)
        if (disposed || controller.signal.aborted) return
        clockOffset.current = Date.parse(snapshot.serverTime) - Date.now()
        // A stop on another device also ends this browser's GPS watch. Ignore
        // snapshots requested before the current session was confirmed.
        if (sharingAtRequest && sharingAtRequest === activeId.current &&
            !snapshot.sessions.some(session => session.sessionId === sharingAtRequest)) stop()
        setMap(snapshot)
        setError('')
      } catch (err) {
        if (!controller.signal.aborted) clear(getLocationErrorMessage(err, 'trip map'))
      } finally {
        if (controller === request) {
          request = null
          if (pending) { pending = false; void refresh() }
        }
      }
    }

    socket.on('connect', () => {
      socket.timeout(6000).emit('location:subscribe', { tripId }, (err, result) => {
        if (disposed || !socket.connected) return
        if (err || !result?.success) return clear('Trip access could not be confirmed. Check your membership and retry.')
        subscribed = true
        void refresh()
      })
    })
    socket.on('location:changed', refresh)
    socket.on('location:access-lost', () => clear('Trip access could not be verified. Sharing stopped.'))
    socket.on('connect_error', () => clear('The live map is unavailable. Check your connection.'))
    socket.on('disconnect', () => clear('Disconnected. Sharing stopped on this device.'))
    socket.connect()
    reload.current = refresh
    window.addEventListener('pagehide', stop)
    const fallback = setInterval(refresh, 15000)
    return () => {
      disposed = true
      clearInterval(fallback)
      window.removeEventListener('pagehide', stop)
      request?.abort()
      reload.current = null
      socket.disconnect()
      stopWatch.current?.()
      stopWatch.current = null
      activeId.current = null
    }
  }, [tripId, token, retry, stop])

  function start(durationSeconds) {
    if (stopWatch.current || pendingStop || !map) return
    setSharing({ locating: true })
    setNotice('')
    stopWatch.current = watchTrip({
      gps: navigator.geolocation, clock, revoke,
      start: fix => startSharing(tripId, { ...fix, durationSeconds }),
      update: sendFix,
      onChange: session => {
        activeId.current = session.sessionId
        setSharing(session)
        reload.current?.()
      },
      onExpire: stop,
      onError: message => { stop(); setNotice(message) },
    })
  }

  return {
    map, error, notice, sharing, pendingStop, start, stop, revoke, clock,
    refresh: () => reload.current?.(), reconnect: () => { setError(''); setRetry(value => value + 1) },
  }
}
