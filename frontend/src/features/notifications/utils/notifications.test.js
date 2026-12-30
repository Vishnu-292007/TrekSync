import test from 'node:test'
import assert from 'node:assert/strict'
import { Bell, MessageCircle, UsersRound } from 'lucide-react'
import {
  formatNotificationTime,
  formatNotificationTimestamp,
  formatUnreadBadge,
  getInvitationActionId,
  getNotificationCategory,
  getNotificationDateGroup,
  getNotificationHref,
  groupNotificationsByDate,
  notificationCategories,
} from './notifications.js'

const groupId = '507f1f77bcf86cd799439011'
const tripId = '507f191e810c19729de860ea'

test('notification types use the supported icons with a safe fallback', () => {
  assert.equal(getNotificationCategory('group_invitation').icon, UsersRound)
  assert.equal(getNotificationCategory('new_message').icon, MessageCircle)
  assert.equal(getNotificationCategory('unknown_type').icon, Bell)
  assert.ok(notificationCategories.some(({ id }) => id === 'welcome'))
})

test('notification relative and exact timestamps handle invalid and future dates', () => {
  const now = Date.UTC(2026, 10, 3, 12, 0, 0)
  assert.equal(formatNotificationTime(new Date(now - 120_000), now), '2 minutes ago')
  assert.equal(formatNotificationTime(new Date(now + 30_000), now), 'Just now')
  assert.equal(formatNotificationTime('not a date', now), 'Time unavailable')
  assert.equal(formatNotificationTimestamp(null), 'Time unavailable')
  assert.match(formatNotificationTimestamp(new Date(now)), /2026/)
})

test('notifications group by local calendar date', () => {
  const now = new Date(2026, 10, 3, 12, 0, 0)
  assert.equal(getNotificationDateGroup(new Date(2026, 10, 3, 8), now), 'Today')
  assert.equal(getNotificationDateGroup(new Date(2026, 10, 2, 8), now), 'Yesterday')
  assert.equal(getNotificationDateGroup(new Date(2026, 10, 1, 8), now), 'Earlier')
  assert.deepEqual(groupNotificationsByDate([
    { id: 'today', createdAt: new Date(2026, 10, 3, 8) },
    { id: 'old', createdAt: new Date(2026, 9, 30, 8) },
  ], now).map(([label, items]) => [label, items.length]), [['Today', 1], ['Earlier', 1]])
})

test('unread badge hides zero and caps counts above 99', () => {
  assert.equal(formatUnreadBadge(0), null)
  assert.equal(formatUnreadBadge(-1), null)
  assert.equal(formatUnreadBadge(4), '4')
  assert.equal(formatUnreadBadge(100), '99+')
})

test('notification destinations are allowlisted and use safe entity IDs', () => {
  assert.equal(getNotificationHref({ type: 'group_invitation', data: { groupId } }), '/groups/invitations')
  assert.equal(getNotificationHref({ type: 'group_activity', data: { groupId } }), `/groups/${groupId}`)
  assert.equal(getNotificationHref({ type: 'trip_update', data: { tripId } }), `/trips/${tripId}`)
  assert.equal(getNotificationHref({ type: 'group_activity', data: { groupId: '../admin' } }), null)
  assert.equal(getNotificationHref({ type: 'welcome', data: { url: 'https://example.com' } }), null)
})

test('invitation actions require an allowlisted type and valid invitation ID', () => {
  assert.equal(getInvitationActionId({ type: 'group_invitation', data: { invitationId: groupId } }), groupId)
  assert.equal(getInvitationActionId({ type: 'group_invitation', data: { invitationId: '../x' } }), null)
  assert.equal(getInvitationActionId({ type: 'trip_update', data: { invitationId: groupId } }), null)
})
