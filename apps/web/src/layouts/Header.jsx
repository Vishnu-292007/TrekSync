
import {
  Search,
  Bell,
  ChevronDown
} from 'lucide-react'

import './Header.css'

function Header() {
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
        <button
          type="button"
          className="notification-button"
          aria-label="Notifications"
        >
          <Bell size={20} />
          <span className="notification-dot"></span>
        </button>

        <div className="header-profile">
          <div className="header-avatar">T</div>

          <div className="header-user-info">
            <strong>Traveler</strong>
            <span>Explorer</span>
          </div>

          <ChevronDown size={17} />
        </div>
      </div>
    </header>
  )
}

export default Header
