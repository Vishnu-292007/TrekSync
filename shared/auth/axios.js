import axios from 'axios'
import { useAuthStore } from './authStore.js'

const api = axios.create({
  // Use a configured gateway origin in production, or the same-origin Vite
  // proxy during local development.
  baseURL: import.meta.env?.VITE_API_BASE_URL?.trim() || '/',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const isPublicAuthRequest = /\/api\/v1\/users\/(login|register)(?:\?|$)/.test(config.url || '')
  const token = useAuthStore.getState().token
  if (!isPublicAuthRequest && token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
}, undefined, { synchronous: true })

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const config = error.config
    const isPublicAuthRequest = /\/api\/v1\/users\/(login|register)(?:\?|$)/.test(config?.url || '')
    const token = useAuthStore.getState().token
    if (error.response?.status === 401 && !isPublicAuthRequest && token &&
        config?.headers?.get?.('Authorization') === `Bearer ${token}`) {
      useAuthStore.getState().clearSession()
    }
    return Promise.reject(error)
  },
)

export default api
