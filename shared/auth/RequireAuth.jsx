import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from './authStore.js'
import { useAuthSessionReady } from './AuthSession.jsx'

export default function RequireAuth({ children }) {
  const token = useAuthStore((state) => state.token)
  const ready = useAuthSessionReady()
  const location = useLocation()

  if (!ready) {
    return <div className="auth-session-loading" role="status">Restoring your TrekSync session…</div>
  }
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}
