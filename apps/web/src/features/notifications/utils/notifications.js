import {
  Bell,
  CalendarDays,
  CircleDollarSign,
  Compass,
  Map as MapIcon,
  PhoneCall,
  UsersRound,
} from 'lucide-react'

export const notificationCategories = [
  { id: 'group_invitation', label: 'Group invitations', icon: UsersRound },
  { id: 'join_request', label: 'Join requests', icon: UsersRound },
  { id: 'group_activity', label: 'Group activity', icon: Compass },
  { id: 'trip_update', label: 'Trip updates', icon: MapIcon },
  { id: 'event_reminder', label: 'Event reminders', icon: CalendarDays },
  { id: 'expense_update', label: 'Expenses', icon: CircleDollarSign },
  { id: 'settlement_update', label: 'Settlements', icon: CircleDollarSign },
  { id: 'call_invitation', label: 'Calls', icon: PhoneCall },
]

const categoryByType = new Map(notificationCategories.map((category) => [category.id, category]))

export function getNotificationCategory(type) {
  return categoryByType.get(type) ?? { label: 'Update', icon: Bell }
}

export function formatNotificationTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Just now'

  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const unit = units.find(([, duration]) => Math.abs(seconds) >= duration)
  if (!unit) return relative.format(Math.round(seconds), 'second')
  return relative.format(Math.round(seconds / unit[1]), unit[0])
}

export function getNotificationHref(notification) {
  const data = notification?.data && typeof notification.data === 'object'
    ? notification.data
    : {}
  const explicitPath = data.href ?? data.url
  if (typeof explicitPath === 'string' && explicitPath.startsWith('/') && !explicitPath.startsWith('//')) {
    return explicitPath
  }

  const groupId = data.groupId?._id ?? data.groupId?.id ?? data.groupId
  if (groupId && ['group_invitation', 'join_request', 'group_activity', 'call_invitation'].includes(notification?.type)) {
    return '/groups'
  }

  const tripId = data.tripId?._id ?? data.tripId?.id ?? data.tripId
  if (tripId && ['trip_update', 'event_reminder', 'expense_update', 'settlement_update'].includes(notification?.type)) {
    return '/trips'
  }

  return null
}
