import api from '../../../lib/axios'

const notificationsPath = '/api/v1/notifications'

export async function getNotifications({ page = 1, limit = 10 } = {}) {
  const response = await api.get(notificationsPath, { params: { page, limit } })
  return response.data?.data
}

export async function getUnreadCount() {
  const response = await api.get(`${notificationsPath}/unread-count`)
  return response.data?.data?.unreadCount ?? 0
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
