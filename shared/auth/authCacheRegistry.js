const queryClients = new Set()

export function registerAuthQueryClient(queryClient) {
  queryClients.add(queryClient)
  return () => queryClients.delete(queryClient)
}

export function clearUserQueryCaches() {
  queryClients.forEach((queryClient) => queryClient.clear())
}
