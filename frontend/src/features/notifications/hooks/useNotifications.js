import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications.api.js'
import { useAuthStore } from '../../../../../shared/auth/authStore.js'

export const notificationKeys = {
  all: ['notifications'],
  unreadCount: (userId) => ['notifications', userId, 'unread-count'],
  lists: ['notifications', 'list'],
  list: (userId, limit, filters) => ['notifications', userId, 'list', limit, filters],
}

export function useNotificationFeed(limit = 10, enabled = true, filters = {}) {
  const userId = useAuthStore((state) => state.user?._id ?? null)
  const normalizedFilters = {
    ...(filters.isRead === undefined ? {} : { isRead: filters.isRead }),
    ...(filters.type ? { type: filters.type } : {}),
  }

  return useInfiniteQuery({
    queryKey: notificationKeys.list(userId, limit, normalizedFilters),
    queryFn: ({ pageParam, signal }) => getNotifications({ page: pageParam, limit, signal, ...normalizedFilters }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const pagination = lastPage?.pagination
      return pagination && pagination.page < pagination.totalPages
        ? pagination.page + 1
        : undefined
    },
    enabled: enabled && Boolean(userId),
    staleTime: 15000,
    refetchInterval: (query) => enabled && Boolean(userId) && query.state.status === 'success' ? 45000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: false,
  })
}

export function useUnreadNotificationCount(enabled = true) {
  const userId = useAuthStore((state) => state.user?._id ?? null)
  return useQuery({
    queryKey: notificationKeys.unreadCount(userId),
    queryFn: ({ signal }) => getUnreadCount({ signal }),
    enabled: enabled && Boolean(userId),
    refetchInterval: (query) => enabled && Boolean(userId) && query.state.status === 'success' ? 30000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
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
