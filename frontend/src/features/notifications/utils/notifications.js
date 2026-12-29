import {
  Bell,
  CalendarDays,
  CircleDollarSign,
  Compass,
  Info,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  PhoneCall,
  UsersRound,
} from 'lucide-react'

// These are the types accepted by Notification Service and therefore safe as
// server-side filter values. Additional presentation aliases stay out of the
// filter menu until a publisher is approved by its service owner.
export const notificationCategories = [
  { id: 'welcome', label: 'General', icon: Info, tone: 'general' },
  { id: 'group_invitation', label: 'Group invitations', icon: UsersRound, tone: 'group' },
  { id: 'join_request', label: 'Join requests', icon: UsersRound, tone: 'group' },
  { id: 'group_activity', label: 'Group activity', icon: Compass, tone: 'group' },
  { id: 'trip_update', label: 'Trip updates', icon: MapIcon, tone: 'trip' },
  { id: 'event_reminder', label: 'Event reminders', icon: CalendarDays, tone: 'trip' },
  { id: 'expense_update', label: 'Expenses', icon: CircleDollarSign, tone: 'expense' },
  { id: 'settlement_update', label: 'Settlements', icon: CircleDollarSign, tone: 'expense' },
  { id: 'call_invitation', label: 'Calls', icon: PhoneCall, tone: 'message' },
]

const categoryByType = new Map(notificationCategories.map((category) => [category.id, category]))
const presentationAliases = new Map([
  ['message', { label: 'Messages', icon: MessageCircle, tone: 'message' }],
  ['new_message', { label: 'Messages', icon: MessageCircle, tone: 'message' }],
  ['message_received', { label: 'Messages', icon: MessageCircle, tone: 'message' }],
  ['location_alert', { label: 'Location alert', icon: MapPin, tone: 'location' }],
  ['location_update', { label: 'Location update', icon: MapPin, tone: 'location' }],
])
const objectIdPattern = /^[a-f\d]{24}$/i

export function getNotificationCategory(type) {
  return categoryByType.get(type) ?? presentationAliases.get(type) ?? { label: 'Update', icon: Bell, tone: 'general' }
}

export function formatNotificationTime(value, now = Date.now()) {
  if (!value) return 'Time unavailable'
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return 'Time unavailable'

  const elapsedSeconds = Math.round((now - timestamp) / 1000)
  if (elapsedSeconds <= 60) return 'Just now'
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]
  const [unit, duration] = units.find(([, seconds]) => elapsedSeconds >= seconds) ?? ['second', 1]
  const amount = Math.max(1, Math.floor(elapsedSeconds / duration))
  return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(-amount, unit)
}

export function formatNotificationTimestamp(value) {
  const timestamp = new Date(value)
  if (!value || !Number.isFinite(timestamp.getTime())) return 'Time unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp)
}

export function getNotificationDateGroup(value, now = new Date()) {
  const timestamp = new Date(value)
  if (!value || !Number.isFinite(timestamp.getTime())) return 'Earlier'
  if (timestamp > now) return 'Today'

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfDate = new Date(timestamp.getFullYear(), timestamp.getMonth(), timestamp.getDate())
  const daysAgo = Math.round((startOfToday - startOfDate) / 86400000)
  if (daysAgo <= 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  return 'Earlier'
}

export function groupNotificationsByDate(notifications, now = new Date()) {
  const groups = new Map([['Today', []], ['Yesterday', []], ['Earlier', []]])
  for (const notification of notifications ?? []) {
    groups.get(getNotificationDateGroup(notification.createdAt, now)).push(notification)
  }
  return [...groups.entries()].filter(([, items]) => items.length > 0)
}

export function formatUnreadBadge(count) {
  if (!Number.isFinite(count) || count <= 0) return null
  return count > 99 ? '99+' : String(Math.floor(count))
}

function getSafeId(value) {
  const id = value && typeof value === 'object' ? value._id ?? value.id : value
  return typeof id === 'string' && objectIdPattern.test(id) ? id : null
}

export function getNotificationHref(notification) {
  const data = notification?.data && typeof notification.data === 'object' ? notification.data : {}
  const groupId = getSafeId(data.groupId)
  const tripId = getSafeId(data.tripId)
  const locationId = getSafeId(data.locationId)

  if (notification?.type === 'group_invitation') {
    return groupId ? '/groups/invitations' : null
  }
  if (groupId && ['join_request', 'group_activity', 'call_invitation'].includes(notification?.type)) {
    return `/groups/${encodeURIComponent(groupId)}`
  }
  if (tripId && notification?.type === 'event_reminder') {
    return `/trips/${encodeURIComponent(tripId)}/events`
  }
  if (tripId && ['expense_update', 'settlement_update'].includes(notification?.type)) {
    return `/trips/${encodeURIComponent(tripId)}/expenses`
  }
  if (tripId && notification?.type === 'trip_update') {
    return `/trips/${encodeURIComponent(tripId)}`
  }
  if (locationId && ['location_alert', 'location_update'].includes(notification?.type)) {
    return `/location/${encodeURIComponent(locationId)}`
  }
  return null
}

export function getInvitationActionId(notification) {
  if (notification?.type !== 'group_invitation') return null
  return getSafeId(notification?.data?.invitationId)
}
