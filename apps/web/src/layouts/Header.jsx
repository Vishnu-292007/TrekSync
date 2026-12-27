
import {
  Search,
  LogOut,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import NotificationBell from '../features/notifications/components/NotificationBell'
import { useAuthStore } from '../../../../shared/auth/authStore.js'

import './Header.css'

function Header() {
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const navigate = useNavigate()

  function signOut() {
    clearSession()
    navigate('/login', { replace: true })
  }

  return (
    <header className="header">
      <div className="header-search">
        <Search size={19} />

        <input
          type="text"
          placeholder="Search trips, groups..."
          aria-label="Search trips and groups"
        />
      </div>

      <div className="header-actions">
        <NotificationBell />

        <button className="header-profile" type="button" onClick={signOut} aria-label="Sign out">
          <div className="header-avatar">{user?.name?.trim()?.charAt(0)?.toUpperCase() || 'T'}</div>

          <div className="header-user-info">
            <strong>{user?.name || 'Traveler'}</strong>
            <span>Sign out</span>
          </div>

          <LogOut size={17} />
        </button>
      </div>
    </header>
  )
}

export default Header
