// The controller owns one browser watcher and one server session. A late
// response to start() must still be revoked after cancellation or navigation.
export function watchTrip({ gps, start, update, revoke, onChange, onError, onExpire, clock = Date.now }) {
  let active = true
  let session
  let sending = false
  let lastSent = -Infinity
  let seq = 0
  let timer
  let watcher

  function stop() {
    if (!active) return
    active = false
    clearTimeout(timer)
    if (watcher !== undefined) gps.clearWatch(watcher)
    if (session) revoke(session.sessionId)
  }

  function fail(message) {
    if (!active) return
    stop()
    onError(message)
  }

  async function observe({ coords, timestamp }) {
    if (!active || sending || clock() - lastSent < 5000) return
    sending = true
    lastSent = clock()
    try {
      const fix = {
        coordinates: { latitude: coords.latitude, longitude: coords.longitude },
        observedAt: new Date(timestamp).toISOString(), accuracyM: coords.accuracy, seq: ++seq,
      }
      if (!session) {
        session = await start(fix)
        if (!active) return revoke(session.sessionId)
        timer = setTimeout(() => {
          stop()
          onExpire?.()
        }, Math.max(0, Date.parse(session.expiresAt) - clock()))
      } else {
        await update(session.sessionId, fix)
      }
      if (active) onChange(session)
    } catch {
      fail('Sharing interrupted. Check your access and connection before starting again.')
    } finally {
      sending = false
    }
  }

  try {
    watcher = gps.watchPosition(observe, () => fail('Unable to get your position. Check location permission and GPS.'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 })
  } catch {
    fail('Location access requires a supported browser on HTTPS or localhost.')
  }
  return active ? stop : null
}
