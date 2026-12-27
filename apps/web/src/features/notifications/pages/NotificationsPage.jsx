import { useMemo, useState } from 'react'
import { Bell, CheckCheck, LoaderCircle, RefreshCw } from 'lucide-react'
import {
  notificationCategories,
} from '../utils/notifications'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationFeed,
  useUnreadNotificationCount,
} from '../hooks/useNotifications'
import NotificationItem from '../components/NotificationItem'
import './NotificationsPage.css'

function getErrorMessage(error) {
  if (error?.response?.status === 401) return 'Your session has expired. Sign in again to continue.'
  if (error?.response?.status === 403) return 'You don’t have access to these notifications.'
  return error?.response?.data?.message || 'Notifications could not be loaded. Check your connection and try again.'
}

function NotificationsPage() {
  const [readFilter, setReadFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const feedQuery = useNotificationFeed(10)
  const countQuery = useUnreadNotificationCount()
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()

  const notifications = useMemo(
    () => feedQuery.data?.pages?.flatMap((page) => page?.notifications ?? []) ?? [],
    [feedQuery.data],
  )
  const visibleNotifications = notifications.filter((notification) => {
    const matchesRead = readFilter === 'all' || !notification.isRead
    const matchesCategory = categoryFilter === 'all' || notification.type === categoryFilter
    return matchesRead && matchesCategory
  })
  const unreadCount = countQuery.data ?? notifications.filter((notification) => !notification.isRead).length
  const hasUnread = notifications.some((notification) => !notification.isRead)
  const lastPage = feedQuery.data?.pages?.at(-1)
  const canLoadMore = Boolean(lastPage?.pagination && lastPage.pagination.page < lastPage.pagination.totalPages)
  const mutationError = markRead.error || markAll.error

  return (
    <section className="notifications-page" aria-labelledby="notifications-title">
      <header className="notifications-page-heading">
        <div>
          <span className="notifications-eyebrow">YOUR TRAVEL COMMUNITY</span>
          <h1 id="notifications-title">Notifications</h1>
          <p>Group and trip updates, all in one place.</p>
        </div>
        {hasUnread && (
          <button
            type="button"
            className="notifications-mark-all"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            {markAll.isPending ? <LoaderCircle size={17} className="notification-spinner" /> : <CheckCheck size={17} />}
            Mark all as read
          </button>
        )}
      </header>

      <div className="notifications-summary" aria-live="polite">
        <span className="notifications-summary-icon"><Bell size={18} /></span>
        <span><strong>{unreadCount}</strong> unread {unreadCount === 1 ? 'notification' : 'notifications'}</span>
      </div>

      <div className="notifications-toolbar">
        <div className="notifications-filter-tabs" role="group" aria-label="Filter notifications by read status">
          <button type="button" className={readFilter === 'all' ? 'is-active' : ''} aria-pressed={readFilter === 'all'} onClick={() => setReadFilter('all')}>All</button>
          <button type="button" className={readFilter === 'unread' ? 'is-active' : ''} aria-pressed={readFilter === 'unread'} onClick={() => setReadFilter('unread')}>Unread{unreadCount > 0 && <span>{unreadCount}</span>}</button>
        </div>
        <label className="notifications-category-filter">
          <span>Category</span>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="all">All categories</option>
            {notificationCategories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
          </select>
        </label>
      </div>

      {mutationError && <p className="notifications-feedback is-error" role="alert">{getErrorMessage(mutationError)}</p>}
      {markRead.isSuccess && <p className="notifications-feedback" role="status">Notification marked as read.</p>}
      {markAll.isSuccess && <p className="notifications-feedback" role="status">All notifications marked as read.</p>}

      {feedQuery.isPending && (
        <div className="notifications-state" role="status">
          <LoaderCircle size={22} className="notification-spinner" />
          <span>Loading your notifications…</span>
        </div>
      )}
      {feedQuery.isError && (
        <div className="notifications-state is-error" role="alert">
          <span>{getErrorMessage(feedQuery.error)}</span>
          <button type="button" onClick={() => feedQuery.refetch()}><RefreshCw size={16} /> Retry</button>
        </div>
      )}
      {feedQuery.isSuccess && visibleNotifications.length === 0 && (
        <div className="notifications-state is-empty">
          <span className="notifications-empty-icon"><Bell size={22} /></span>
          <h2>{readFilter === 'unread' ? 'You’re all caught up' : notifications.length ? 'No matches found' : 'No notifications yet'}</h2>
          <p>{readFilter === 'unread' ? 'New group and trip updates will show here.' : notifications.length ? 'Try a different notification category.' : 'When your groups and trips have news, you’ll find it here.'}</p>
        </div>
      )}

      {visibleNotifications.length > 0 && (
        <div className="notifications-list" aria-label="Notifications">
          {visibleNotifications.map((notification) => (
            <NotificationItem
              key={notification._id}
              notification={notification}
              marking={markRead.isPending && markRead.variables === notification._id}
              onMarkRead={(id) => markRead.mutate(id)}
            />
          ))}
        </div>
      )}

      {canLoadMore && (
        <div className="notifications-load-more">
          <button type="button" onClick={() => feedQuery.fetchNextPage()} disabled={feedQuery.isFetchingNextPage}>
            {feedQuery.isFetchingNextPage && <LoaderCircle size={16} className="notification-spinner" />}
            {feedQuery.isFetchingNextPage ? 'Loading more…' : 'Load more'}
          </button>
        </div>
      )}
    </section>
  )
}

export default NotificationsPage
