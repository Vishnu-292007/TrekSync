import test from 'node:test'
import assert from 'node:assert/strict'
import { notificationKeys } from './useNotifications.js'

test('notification query keys isolate two authenticated users', () => {
  assert.notDeepEqual(notificationKeys.unreadCount('user-a'), notificationKeys.unreadCount('user-b'))
  assert.notDeepEqual(
    notificationKeys.list('user-a', 10, { isRead: false }),
    notificationKeys.list('user-b', 10, { isRead: false }),
  )
})
