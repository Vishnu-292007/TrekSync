import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, ChevronRight, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationFeed,
  useUnreadNotificationCount,
} from '../hooks/useNotifications'
import NotificationItem from './NotificationItem'

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const countQuery = useUnreadNotificationCount()
  const feedQuery = useNotificationFeed(10, open)
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  const unreadCount = countQuery.data ?? 0
  const recent = (feedQuery.data?.pages?.flatMap((page) => page?.notifications ?? []) ?? []).slice(0, 5)
  const hasUnread = unreadCount > 0

  useEffect(() => {
    if (!open) return undefined

    function handlePointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    function handleKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  return (
    <div className="notification-bell-wrap" ref={rootRef}>
      <button
        type="button"
        className="notification-button"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="notification-popover"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <section className="notification-popover" id="notification-popover" role="dialog" aria-label="Recent notifications">
          <div className="notification-popover-heading">
            <div>
              <h2>Notifications</h2>
              <p>{unreadCount === 1 ? '1 unread update' : `${unreadCount} unread updates`}</p>
            </div>
            {hasUnread && (
              <button
                className="notification-mark-all"
                type="button"
                onClick={() => markAll.mutate()}
                disabled={markAll.isPending}
              >
                {markAll.isPending ? <LoaderCircle size={15} className="notification-spinner" /> : <CheckCheck size={15} />}
                Mark all read
              </button>
            )}
          </div>

          {countQuery.isError && (
            <div className="notification-popover-state is-error" role="status">
              <p>The unread count could not be refreshed.</p>
              <button type="button" onClick={() => countQuery.refetch()}>Try again</button>
            </div>
          )}

          {feedQuery.isPending && <div className="notification-popover-state" role="status"><LoaderCircle size={18} className="notification-spinner" /> Loading updates…</div>}
          {feedQuery.isError && !feedQuery.data && (
            <div className="notification-popover-state is-error" role="alert">
              <p>{feedQuery.error?.response?.status === 401 ? 'Sign in again to see your notifications.' : 'Notifications could not be loaded.'}</p>
              <button type="button" onClick={() => feedQuery.refetch()}>Try again</button>
            </div>
          )}
          {feedQuery.isError && feedQuery.data && (
            <div className="notification-popover-state is-error" role="status">
              <p>Couldn’t refresh notifications.</p>
              <button type="button" onClick={() => feedQuery.refetch()}>Try again</button>
            </div>
          )}
          {feedQuery.data && recent.length === 0 && !feedQuery.isError && (
            <div className="notification-popover-state">You’re all caught up.</div>
          )}
          {recent.length > 0 && (
            <div className="notification-popover-list">
              {recent.map((notification) => (
                <NotificationItem
                  key={notification._id}
                  notification={notification}
                  compact
                  onNavigate={() => setOpen(false)}
                  marking={markRead.isPending && markRead.variables === notification._id}
                  onMarkRead={(id) => markRead.mutate(id)}
                />
              ))}
            </div>
          )}

          <Link className="notification-popover-footer" to="/notifications" onClick={() => setOpen(false)}>
            View all notifications <ChevronRight size={16} />
          </Link>
        </section>
      )}
    </div>
  )
}

export default NotificationBell
