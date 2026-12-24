
import { Link } from 'react-router-dom'

import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock3,
  Compass,
  MapPin,
  Plus,
  UsersRound
} from 'lucide-react'

import './Dashboard.css'

// Sample group information
const groups = [
  {
    id: 1,
    name: 'Weekend Wanderers',
    members: 8,
    initials: 'WW',
    color: 'green',
    memberAvatars: ['M', 'A', 'R'],
    activity: 'Planning a weekend escape'
  },
  {
    id: 2,
    name: 'Travel Buddies',
    members: 12,
    initials: 'TB',
    color: 'orange',
    memberAvatars: ['S', 'K', 'P'],
    activity: 'Shared new travel photos'
  },
  {
    id: 3,
    name: 'Mountain Explorers',
    members: 6,
    initials: 'ME',
    color: 'purple',
    memberAvatars: ['J', 'D', 'V'],
    activity: 'Discussing destinations'
  }
]

// Sample recent activities
const activities = [
  {
    id: 1,
    icon: UsersRound,
    color: 'activity-green',
    title: 'New member joined',
    description: 'Travel Buddies welcomed a new member.',
    time: 'Recently'
  },
  {
    id: 2,
    icon: CalendarDays,
    color: 'activity-orange',
    title: 'Trip dates updated',
    description: 'Munnar Weekend trip dates were updated.',
    time: 'Recently'
  },
  {
    id: 3,
    icon: Camera,
    color: 'activity-purple',
    title: 'New photos shared',
    description: 'Weekend Wanderers shared travel memories.',
    time: 'Recently'
  }
]

// Sample notifications
const notifications = [
  {
    id: 1,
    title: 'Group invitation',
    description: 'You have a new travel group invitation.',
    icon: UsersRound
  },
  {
    id: 2,
    title: 'Upcoming trip',
    description: 'Check the details of your next adventure.',
    icon: Compass
  },
  {
    id: 3,
    title: 'Travel reminder',
    description: 'Your group has an upcoming activity.',
    icon: CalendarDays
  }
]

function Dashboard() {
  return (
    <div className="dashboard-page">

      {/* Welcome Section */}
      <section className="dashboard-welcome">

        <div>
          <p className="dashboard-eyebrow">
            YOUR PERSONAL TRAVEL SPACE
          </p>

          <h1>Welcome back, Traveler!</h1>

          <p className="dashboard-subtitle">
            Your next adventure is waiting.
            Let's make some memories together.
          </p>
        </div>

        <Link
          to="/groups"
          className="dashboard-primary-button"
        >
          <Plus size={17} />
          Find your people
        </Link>

      </section>

      {/* Featured Trip */}
      <section className="dashboard-featured-trip">

        <img
          src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1400&auto=format&fit=crop&q=85"
          alt="Beautiful mountain travel destination"
        />

        <div className="featured-trip-overlay"></div>

        <div className="featured-trip-content">

          <span className="featured-trip-label">
            <Compass size={14} />
            YOUR NEXT ADVENTURE
          </span>

          <h2>A Weekend in Munnar</h2>

          <p>
            Escape into the mountains, enjoy the fresh air
            and explore beautiful places with your friends.
          </p>

          <div className="featured-trip-details">

            <span>
              <MapPin size={15} />
              Munnar, Kerala
            </span>

            <span>
              <CalendarDays size={15} />
              12 – 14 January 2027
            </span>

            <span>
              <UsersRound size={15} />
              8 Travelers
            </span>

          </div>

          <Link
            to="/trips"
            className="featured-trip-button"
          >
            View trip details
            <ArrowRight size={16} />
          </Link>

        </div>

      </section>

      {/* Quick Actions */}
      <section className="dashboard-quick-actions">

        <Link to="/groups" className="quick-action">

          <div className="quick-action-icon quick-green">
            <UsersRound size={21} />
          </div>

          <div>
            <strong>Find a group</strong>
            <span>Meet fellow travelers</span>
          </div>

          <ArrowUpRight size={17} />

        </Link>

        <Link to="/trips" className="quick-action">

          <div className="quick-action-icon quick-orange">
            <Compass size={21} />
          </div>

          <div>
            <strong>Plan a trip</strong>
            <span>Start a new adventure</span>
          </div>

          <ArrowUpRight size={17} />

        </Link>

        <Link to="/location" className="quick-action">

          <div className="quick-action-icon quick-purple">
            <MapPin size={21} />
          </div>

          <div>
            <strong>Share location</strong>
            <span>Stay connected</span>
          </div>

          <ArrowUpRight size={17} />

        </Link>

      </section>

      {/* Dashboard Main Content */}
      <section className="dashboard-content-grid">

        {/* Left Column */}
        <div className="dashboard-left-column">

          {/* My Groups */}
          <section className="dashboard-panel">

            <div className="panel-heading">

              <div>
                <span className="panel-eyebrow">
                  YOUR TRAVEL COMMUNITY
                </span>

                <h2>My Groups</h2>

                <p>
                  People who make every journey special.
                </p>
              </div>

              <Link to="/groups" className="view-all-link">
                View all
                <ArrowUpRight size={16} />
              </Link>

            </div>

            <div className="dashboard-group-list">

              {groups.map((group) => (

                <div
                  className="dashboard-group-item"
                  key={group.id}
                >

                  {/* Group Initials */}
                  <div className={`group-avatar ${group.color}`}>
                    {group.initials}
                  </div>

                  {/* Group Information */}
                  <div className="group-information">

                    <h3>{group.name}</h3>

                    <p>{group.activity}</p>

                    {/* Group Member Avatars */}
                    <div className="group-members-preview">

                      {group.memberAvatars.map((avatar, index) => (

                        <span
                          className="group-member-avatar"
                          key={`${group.id}-${index}`}
                        >
                          {avatar}
                        </span>

                      ))}

                      <span className="group-total-members">
                        +{group.members - group.memberAvatars.length}
                        {' '}members
                      </span>

                    </div>

                  </div>

                  {/* View Group */}
                  <Link
                    to="/groups"
                    className="group-open-link"
                    aria-label={`View ${group.name}`}
                  >
                    <ArrowRight size={17} />
                  </Link>

                </div>

              ))}

            </div>

            <Link
              to="/groups"
              className="create-group-link"
            >
              <Plus size={16} />
              Explore more communities
            </Link>

          </section>

          {/* Recent Activity */}
          <section className="dashboard-panel activity-panel">

            <div className="panel-heading">

              <div>
                <span className="panel-eyebrow">
                  WHAT'S HAPPENING
                </span>

                <h2>Recent Activity</h2>

                <p>
                  Stay updated with your travel communities.
                </p>
              </div>

              <Clock3
                size={20}
                className="panel-heading-icon"
              />

            </div>

            <div className="activity-list">

              {activities.map((activity) => {

                const Icon = activity.icon

                return (
                  <div
                    className="activity-item"
                    key={activity.id}
                  >

                    <div className={`activity-icon ${activity.color}`}>
                      <Icon size={18} />
                    </div>

                    <div className="activity-information">

                      <strong>{activity.title}</strong>

                      <p>{activity.description}</p>

                    </div>

                    <span className="activity-time">
                      {activity.time}
                    </span>

                  </div>
                )
              })}

            </div>

          </section>

        </div>

        {/* Right Column */}
        <aside className="dashboard-right-column">

          {/* Notifications */}
          <section className="dashboard-panel notifications-panel">

            <div className="panel-heading">

              <div>
                <span className="panel-eyebrow">
                  STAY CONNECTED
                </span>

                <h2>Notifications</h2>

                <p>Important updates for you.</p>
              </div>

              <Bell
                size={20}
                className="panel-heading-icon"
              />

            </div>

            <div className="notification-list">

              {notifications.map((notification) => {

                const Icon = notification.icon

                return (
                  <div
                    className="notification-item"
                    key={notification.id}
                  >

                    <div className="notification-icon">
                      <Icon size={17} />
                    </div>

                    <div>
                      <strong>{notification.title}</strong>
                      <p>{notification.description}</p>
                    </div>

                    <span className="notification-unread"></span>

                  </div>
                )
              })}

            </div>

            <Link
              to="/notifications"
              className="notification-view-link"
            >
              View all notifications
              <ArrowRight size={15} />
            </Link>

          </section>

          {/* Travel Inspiration */}
          <section className="dashboard-inspiration">

            <img
              src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900&auto=format&fit=crop&q=85"
              alt="Beautiful mountain peaks"
            />

            <div className="inspiration-overlay"></div>

            <div className="inspiration-content">

              <span>TRAVEL INSPIRATION</span>

              <h3>
                Somewhere new
                is calling.
              </h3>

              <p>
                Discover places worth exploring with your friends.
              </p>

              <Link to="/groups">
                Explore communities
                <ArrowRight size={15} />
              </Link>

            </div>

          </section>

          {/* Motivational Message */}
          <div className="dashboard-motivation">
            <CheckCircle2 size={18} />

            <span>
              Make time for the journeys that matter.
            </span>
          </div>

        </aside>

      </section>

    </div>
  )
}

export default Dashboard
