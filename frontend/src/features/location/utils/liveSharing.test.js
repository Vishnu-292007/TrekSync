import { test } from 'node:test'
import assert from 'node:assert/strict'
import { watchTrip } from './liveSharing.js'

function fixture(t, overrides = {}) {
  let time = Date.now()
  let observe, error
  const calls = []
  const session = { sessionId: 'session', expiresAt: new Date(time + 60000).toISOString() }
  const stop = watchTrip({
    gps: {
      watchPosition(ok, fail, options) {
        assert.equal(options.maximumAge, 0)
        observe = ok
        error = fail
        return 0
      },
      clearWatch: id => calls.push(['clear', id]),
    },
    start: async fix => { calls.push(['start', fix]); return session },
    update: async (id, fix) => calls.push(['update', id, fix]),
    revoke: id => calls.push(['stop', id]),
    onError: message => calls.push(['error', message]),
    onChange: () => calls.push(['changed']),
    clock: () => time,
    ...overrides,
  })
  t.after(() => stop?.())
  return {
    calls, stop, error, session,
    fix(elapsed = 0) {
      time += elapsed
      return observe({ coords: { latitude: 0, longitude: 0, accuracy: 6 }, timestamp: time })
    },
  }
}

test('one browser watch throttles fixes, sequences updates and stops once', async t => {
  const { calls, fix, stop } = fixture(t)
  await fix()
  await fix(4999)
  await fix(1)
  stop()
  stop()
  await fix(5000)
  assert.deepEqual(calls.map(c => c[0]), ['start', 'changed', 'update', 'changed', 'clear', 'stop'])
  assert.equal(calls[0][1].seq, 1)
  assert.deepEqual(calls[0][1].coordinates, { latitude: 0, longitude: 0 })
  assert.equal(calls[2][2].seq, 2)
  assert.deepEqual(calls.slice(-2), [['clear', 0], ['stop', 'session']])
})

test('a late start after navigation is revoked without resuming sharing', async t => {
  let resolve
  const { calls, session, fix, stop } = fixture(t, {
    start: () => new Promise(done => { resolve = done }),
  })
  const pending = fix()
  await fix(5000)
  stop()
  resolve(session)
  await pending
  assert.deepEqual(calls, [['clear', 0], ['stop', 'session']])
})

test('permission denial clears the watcher without creating a session', async t => {
  const { calls, error, fix } = fixture(t)
  error()
  await fix()
  assert.deepEqual(calls.map(c => c[0]), ['clear', 'error'])
})

test('an update failure revokes the server session and stops GPS', async t => {
  const { calls, fix } = fixture(t, { update: async () => { throw new Error('offline') } })
  await fix()
  await fix(6000)
  assert.deepEqual(calls.slice(-3).map(c => c[0]), ['clear', 'stop', 'error'])
})

test('expiry clears the watcher even without another position', async t => {
  let expired = false
  const { calls, fix } = fixture(t, {
    start: async () => ({ sessionId: 'short', expiresAt: new Date(0).toISOString() }),
    onExpire: () => { expired = true },
  })
  await fix()
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(expired, true)
  assert.deepEqual(calls.slice(-2), [['clear', 0], ['stop', 'short']])
})
