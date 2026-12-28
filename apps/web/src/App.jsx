import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom'

import MainLayout from './layouts/MainLayout'
import Dashboard from './features/dashboard/pages/Dashboard'
import NotificationsPage from './features/notifications/pages/NotificationsPage'
import ExploreLocationsPage from './features/location/pages/ExploreLocationsPage'
import LocationDetailsPage from './features/location/pages/LocationDetailsPage'
import TripMapPage from './features/location/pages/TripMapPage'
import AuthPage from '../../../shared/auth/AuthPage.jsx'
import RequireAuth from '../../../shared/auth/RequireAuth.jsx'

import './App.css'

function PlaceholderPage({ title }) {
  return (
    <div className="placeholder-page">
      <h1>{title}</h1>
      <p>This section will be implemented separately.</p>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>

          <Route
            index
            element={<Navigate to="/dashboard" replace />}
          />

          <Route
            path="dashboard"
            element={<Dashboard />}
          />

          <Route
            path="groups"
            element={<PlaceholderPage title="My Groups" />}
          />

          <Route
            path="trips"
            element={<PlaceholderPage title="My Trips" />}
          />

          <Route path="location" element={<ExploreLocationsPage />} />
          <Route path="location/:locationId" element={<LocationDetailsPage />} />
          <Route path="trips/:tripId/map" element={<TripMapPage />} />

          <Route path="notifications" element={<NotificationsPage />} />

          <Route
            path="profile"
            element={<PlaceholderPage title="My Profile" />}
          />

        </Route>

        <Route
          path="*"
          element={<Navigate to="/dashboard" replace />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
