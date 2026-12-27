import { QueryClient } from '@tanstack/react-query'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => error?.response?.status !== 401 && failureCount < 1,
    },
  },
})

export default queryClient
