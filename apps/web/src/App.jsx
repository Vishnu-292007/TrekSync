import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom'

import MainLayout from './layouts/MainLayout'
import Dashboard from './features/dashboard/pages/Dashboard'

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
        <Route path="/" element={<MainLayout />}>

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

          <Route
            path="location"
            element={<PlaceholderPage title="Location Sharing" />}
          />

          <Route
            path="notifications"
            element={<PlaceholderPage title="Notifications" />}
          />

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