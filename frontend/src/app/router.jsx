import EventsPage from "../features/events/pages/EventsPage.jsx";
import AddExpensePage from "../features/expenses/pages/AddExpensePage.jsx";
import SettlementPage from "../features/expenses/pages/SettlementPage.jsx";
import ExpensesPage from "../features/expenses/pages/ExpensesPage.jsx";
import CreateEventPage from "../features/events/pages/CreateEventPage.jsx";
import TripsPage from "../features/trips/pages/TripsPage.jsx";
import { createBrowserRouter } from "react-router-dom";
import CreateTripPage from "../features/trips/pages/CreateTripPage.jsx";
import App from "./App.jsx";
import TripDetailsPage from "../features/trips/pages/TripDetailsPage.jsx";
import GroupsPage from "../features/groups/pages/GroupsPage.jsx";
import CreateGroupPage from "../features/groups/pages/CreateGroupPage.jsx";
import GroupDetailsPage from "../features/groups/pages/GroupDetailsPage.jsx";
import DiscoverPublicGroupsPage from "../features/groups/pages/DiscoverPublicGroupsPage.jsx";
import PendingJoinRequestsPage from "../features/groups/pages/PendingJoinRequestsPage.jsx";
import PendingInvitationsPage from "../features/groups/pages/PendingInvitationsPage.jsx";
import GroupSettingsPage from "../features/groups/pages/GroupSettingsPage.jsx";
import GroupMembersPage from "../features/groups/pages/GroupMembersPage.jsx";
import AuthPage from "../../../shared/auth/AuthPage.jsx";
import RequireAuth from "../../../shared/auth/RequireAuth.jsx";
import MainLayout from "../layouts/MainLayout.jsx";
import Dashboard from "../features/dashboard/pages/Dashboard.jsx";
import NotificationsPage from "../features/notifications/pages/NotificationsPage.jsx";
import ExploreLocationsPage from "../features/location/pages/ExploreLocationsPage.jsx";
import LocationDetailsPage from "../features/location/pages/LocationDetailsPage.jsx";
import TripMapPage from "../features/location/pages/TripMapPage.jsx";

const protectedElement = (element) => <RequireAuth>{element}</RequireAuth>;

const router = createBrowserRouter([
  { path: "/trips/:tripId/settlement", element: <SettlementPage /> },
  { path: "/trips/:tripId/expenses/create", element: <AddExpensePage /> },
  { path: "/trips/:tripId/expenses", element: <ExpensesPage /> },
  { path: "/trips/:tripId/events/create", element: <CreateEventPage /> },
  { path: "/trips/:tripId/events", element: <EventsPage /> },
  { path: "/trips/:tripId", element: <TripDetailsPage /> },
  { path: "/groups/:groupId/trips/create", element: <CreateTripPage /> },
  { path: "/trips", element: <TripsPage /> },
  { path: "/", element: <App /> },
  {
    path: "/",
    element: protectedElement(<MainLayout />),
    children: [
      { path: "dashboard", element: <Dashboard /> },
      { path: "groups", element: <GroupsPage /> },
      { path: "groups/create", element: <CreateGroupPage /> },
      { path: "groups/discover", element: <DiscoverPublicGroupsPage /> },
      { path: "groups/invitations", element: <PendingInvitationsPage /> },
      { path: "groups/:groupId", element: <GroupDetailsPage /> },
      { path: "groups/:groupId/join-requests", element: <PendingJoinRequestsPage /> },
      { path: "groups/:groupId/members", element: <GroupMembersPage /> },
      { path: "groups/:groupId/settings", element: <GroupSettingsPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "location", element: <ExploreLocationsPage /> },
      { path: "location/:locationId", element: <LocationDetailsPage /> },
      { path: "trips/:tripId/map", element: <TripMapPage /> },
    ],
  },
  { path: "/login", element: <AuthPage mode="login" homePath="/groups" /> },
  { path: "/register", element: <AuthPage mode="register" homePath="/groups" /> },
]);

export default router;
