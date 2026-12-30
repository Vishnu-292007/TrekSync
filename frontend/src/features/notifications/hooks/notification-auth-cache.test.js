import test from 'node:test'
import assert from 'node:assert/strict'
import { useAuthStore } from '../../../../../shared/auth/authStore.js'
import { registerAuthQueryClient } from '../../../../../shared/auth/authCacheRegistry.js'

test('logout clears registered query caches containing notification data', () => {
  let clearCount = 0
  const unregister = registerAuthQueryClient({ clear: () => { clearCount += 1 } })
  try {
    useAuthStore.getState().clearSession()
    assert.equal(clearCount, 1)
  } finally {
    unregister()
  }
})
