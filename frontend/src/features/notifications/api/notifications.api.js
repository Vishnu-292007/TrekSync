import api from '../../../lib/axios.js'

const notificationsPath = '/api/v1/notifications'

export async function getNotifications({ page = 1, limit = 10, isRead, type, signal } = {}) {
  const response = await api.get(notificationsPath, {
    params: { page, limit, ...(isRead === undefined ? {} : { isRead }), ...(type ? { type } : {}) },
    signal,
  })
  const result = response.data?.data
  if (!Array.isArray(result?.notifications) || !result?.pagination) {
    throw new Error('Notification service returned an invalid list response.')
  }
  return result
}

export async function getUnreadCount({ signal } = {}) {
  const response = await api.get(`${notificationsPath}/unread-count`, { signal })
  const unreadCount = response.data?.data?.unreadCount
  if (!Number.isInteger(unreadCount) || unreadCount < 0) {
    throw new Error('Notification service returned an invalid unread count.')
  }
  return unreadCount
}

export async function markNotificationRead(notificationId) {
  const response = await api.patch(
    `${notificationsPath}/${encodeURIComponent(notificationId)}/read`,
  )
  return response.data?.data
}

export async function markAllNotificationsRead() {
  const response = await api.patch(`${notificationsPath}/read-all`)
  return response.data?.data
}
