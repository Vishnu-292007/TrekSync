import { Check, Circle } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  formatNotificationTime,
  getNotificationCategory,
  getNotificationHref,
} from '../utils/notifications'

function NotificationItem({ notification, compact = false, marking = false, onMarkRead, onNavigate }) {
  const category = getNotificationCategory(notification.type)
  const Icon = category.icon
  const href = getNotificationHref(notification)
  const content = (
    <>
      <span className={`notification-item-icon ${notification.isRead ? '' : 'is-unread'}`} aria-hidden="true">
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
          <time dateTime={notification.createdAt}>{formatNotificationTime(notification.createdAt)}</time>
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
    </article>
  )
}

export default NotificationItem
