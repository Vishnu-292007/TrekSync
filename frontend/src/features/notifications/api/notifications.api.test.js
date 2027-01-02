import test from 'node:test'
import assert from 'node:assert/strict'
import api from '../../../lib/axios.js'
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.api.js'

async function withMockAdapter(run) {
  const previousAdapter = api.defaults.adapter
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = config.url.endsWith('/unread-count')
      ? { success: true, data: { unreadCount: 7 } }
      : config.url.endsWith('/read-all')
        ? { success: true, data: { modifiedCount: 3 } }
        : { success: true, data: { notifications: [], pagination: { page: 1, totalPages: 0 } } }
    return { config, data, headers: {}, status: 200, statusText: 'OK' }
  }
  try {
    await run(calls)
  } finally {
    api.defaults.adapter = previousAdapter
  }
}

test('notification API uses authenticated same-origin routes and server filters', async () => {
  await withMockAdapter(async (calls) => {
    await getNotifications({ page: 2, limit: 5, isRead: false, type: 'group_invitation' })
    assert.equal(await getUnreadCount(), 7)
    await markNotificationRead('notification-id')
    await markAllNotificationsRead()
    assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
      ['get', '/api/v1/notifications'],
      ['get', '/api/v1/notifications/unread-count'],
      ['patch', '/api/v1/notifications/notification-id/read'],
      ['patch', '/api/v1/notifications/read-all'],
    ])
    assert.deepEqual(calls[0].params, { page: 2, limit: 5, isRead: false, type: 'group_invitation' })
  })
})

test('notification API rejects malformed backend list and count responses', async () => {
  const previousAdapter = api.defaults.adapter
  try {
    api.defaults.adapter = async (config) => ({
      config,
      data: { success: true, data: config.url.endsWith('/unread-count') ? { unreadCount: 'many' } : {} },
      headers: {}, status: 200, statusText: 'OK',
    })
    await assert.rejects(getNotifications(), /invalid list response/)
    await assert.rejects(getUnreadCount(), /invalid unread count/)
  } finally {
    api.defaults.adapter = previousAdapter
  }
})
