import axios from 'axios'
import { useAuthStore } from './authStore.js'

const api = axios.create({
  // Keep API traffic same-origin so the app always uses its APISIX gateway path.
  baseURL: '/',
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
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const config = error.config
    const isPublicAuthRequest = /\/api\/v1\/users\/(login|register)(?:\?|$)/.test(config?.url || '')
    if (error.response?.status === 401 && !isPublicAuthRequest && useAuthStore.getState().token) {
      useAuthStore.getState().clearSession()
    }
    return Promise.reject(error)
  },
)

export default api
