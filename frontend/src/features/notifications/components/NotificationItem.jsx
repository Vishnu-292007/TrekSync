import { Check, Circle, LoaderCircle, X } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useGroups } from '../../groups/useGroups.js'
import { respondToInvitation } from '../../groups/api/groups.api'
import { markNotificationRead } from '../api/notifications.api'
import { notificationKeys } from '../hooks/useNotifications'
import {
  formatNotificationTime,
  formatNotificationTimestamp,
  getInvitationActionId,
  getNotificationCategory,
  getNotificationHref,
} from '../utils/notifications'
import './NotificationItem.css'

function NotificationItem({ notification, compact = false, marking = false, onMarkRead, onNavigate }) {
  const queryClient = useQueryClient()
  const [actionStatus, setActionStatus] = useState(null)
  const [actionFeedback, setActionFeedback] = useState('')
  const category = getNotificationCategory(notification.type)
  const Icon = category.icon
  const href = getNotificationHref(notification)
  const invitationId = getInvitationActionId(notification)
  const invitationStatus = String(notification?.data?.status ?? '').toLowerCase()
  const actionable = Boolean(invitationId && (!invitationStatus || invitationStatus === 'pending') && !actionStatus)
  const invitations = useGroups('invitations', undefined, actionable)
  const canRespond = actionable && invitations.data?.some(row => row._id === invitationId)
  const respond = useMutation({
    mutationFn: (status) => respondToInvitation(invitationId, status),
    onSuccess: async (result, status) => {
      if (String(result?.data?.status ?? '').toLowerCase() !== status) {
        throw new Error('Invitation response was not confirmed by Group Service.')
      }
      setActionStatus(status)
      setActionFeedback(status === 'accepted' ? 'Invitation accepted.' : 'Invitation declined.')
      const readResult = await markNotificationRead(notification._id).then(() => true).catch(() => false)
      setActionFeedback(readResult
        ? (status === 'accepted' ? 'Invitation accepted.' : 'Invitation declined.')
        : 'Invitation updated. This notification could not be marked as read.')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
      ])
    },
    onError: (error) => {
      const status = error?.response?.status
      if (status === 401) setActionFeedback('Your session expired. Sign in again to respond.')
      else if (status === 403) setActionFeedback('You are not authorized to respond to this invitation.')
      else if (status === 404) setActionFeedback('This invitation is no longer available.')
      else if (status === 410) setActionFeedback('This invitation has expired.')
      else if (status === 409) setActionFeedback(error.response.data?.message || 'The invitation could not be accepted.')
      else setActionFeedback('The invitation could not be updated. Please try again.')
      if ([403, 404, 409, 410].includes(status)) {
        queryClient.invalidateQueries({ queryKey: notificationKeys.all })
        queryClient.invalidateQueries({ queryKey: ['groups'] })
      }
    },
  })
  const content = (
    <>
      <span className={`notification-item-icon is-${category.tone} ${notification.isRead ? '' : 'is-unread'}`} aria-hidden="true">
        <Icon size={compact ? 16 : 18} strokeWidth={1.9} />
      </span>
      <span className="notification-item-copy">
        <span className="notification-item-heading">
          <strong>{notification.title}</strong>
          {!notification.isRead && <><span className="notification-unread-dot" aria-hidden="true" /><span className="sr-only">Unread</span></>}
        </span>
        <span className="notification-item-message">{notification.message}</span>
        <span className="notification-item-meta">
          <span>{category.label}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={notification.createdAt} title={formatNotificationTimestamp(notification.createdAt)}>
            {formatNotificationTime(notification.createdAt)}
          </time>
        </span>
      </span>
    </>
  )

  return (
    <article className={`notification-item-row ${notification.isRead ? 'is-read' : 'is-unread'} ${compact ? 'is-compact' : ''}`}>
      {href ? (
        <Link className="notification-item-link" to={href} onClick={onNavigate}>
          {content}
          <span className="sr-only">Open related item</span>
        </Link>
      ) : (
        <div className="notification-item-link">{content}</div>
      )}
      {!notification.isRead && onMarkRead && (
        <button
          type="button"
          className="notification-mark-read"
          onClick={() => onMarkRead(notification._id)}
          disabled={marking}
          aria-label={`Mark ${notification.title} as read`}
          title="Mark as read"
        >
          {marking ? <Circle size={16} className="notification-spinner" /> : <Check size={16} />}
        </button>
      )}
      {canRespond && (
        <div className="notification-actions" aria-label="Invitation actions">
          <button type="button" onClick={() => respond.mutate('accepted')} disabled={respond.isPending}>
            {respond.isPending && respond.variables === 'accepted' ? <LoaderCircle size={14} className="notification-spinner" /> : <Check size={14} />}
            Accept
          </button>
          <button type="button" className="is-secondary" onClick={() => respond.mutate('rejected')} disabled={respond.isPending}>
            {respond.isPending && respond.variables === 'rejected' ? <LoaderCircle size={14} className="notification-spinner" /> : <X size={14} />}
            Decline
          </button>
        </div>
      )}
      {actionFeedback && <p className={`notification-action-feedback ${respond.isError ? 'is-error' : ''}`} role="status">{actionFeedback}</p>}
    </article>
  )
}

export default NotificationItem
