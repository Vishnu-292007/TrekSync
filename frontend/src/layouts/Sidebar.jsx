
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  UsersRound,
  Map,
  MapPin,
  Bell,
  UserRound,
  Mountain
} from 'lucide-react'
import './Sidebar.css'

const navigationItems = [
  {
    name: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard
  },
  {
    name: 'My Groups',
    path: '/groups',
    icon: UsersRound
  },
  {
    name: 'My Trips',
    path: '/trips',
    icon: Map
  },
  {
    name: 'Location',
    path: '/location',
    icon: MapPin
  },
  {
    name: 'Notifications',
    path: '/notifications',
    icon: Bell
  },
  {
    name: 'Profile',
    path: '/profile',
    icon: UserRound
  }
]

function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">
          <Mountain size={25} />
        </div>

        <div>
          <h2>TrekSync</h2>
          <span>Travel together</span>
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">MENU</p>

        <nav className="sidebar-navigation">
          {navigationItems.map((item) => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.name}
                to={item.path}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.name}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="profile-avatar">T</div>

        <div className="profile-info">
          <strong>Traveler</strong>
          <span>Explore the world</span>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
