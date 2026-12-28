import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications.api'

export const notificationKeys = {
  all: ['notifications'],
  unreadCount: ['notifications', 'unread-count'],
  lists: ['notifications', 'list'],
  list: (limit, filters) => ['notifications', 'list', limit, filters],
}

export function useNotificationFeed(limit = 10, enabled = true, filters = {}) {
  const normalizedFilters = {
    ...(filters.isRead === undefined ? {} : { isRead: filters.isRead }),
    ...(filters.type ? { type: filters.type } : {}),
  }

  return useInfiniteQuery({
    queryKey: notificationKeys.list(limit, normalizedFilters),
    queryFn: ({ pageParam }) => getNotifications({ page: pageParam, limit, ...normalizedFilters }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const pagination = lastPage?.pagination
      return pagination && pagination.page < pagination.totalPages
        ? pagination.page + 1
        : undefined
    },
    enabled,
    staleTime: 15000,
    refetchInterval: (query) => enabled && query.state.status === 'success' ? 45000 : false,
    retry: false,
  })
}

export function useUnreadNotificationCount(enabled = true) {
  return useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: getUnreadCount,
    enabled,
    refetchInterval: (query) => query.state.status === 'success' ? 30000 : false,
    staleTime: 15000,
    retry: false,
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
}
