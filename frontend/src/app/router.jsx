import { createBrowserRouter } from "react-router-dom";

import ProtectedRoute from "../features/auth/components/ProtectedRoute.jsx";
import MainLayout from "../layouts/MainLayout.jsx";

function lazyPage(importPage) {
  return async () => {
    const module = await importPage();
    return { Component: module.default };
  };
}

const router = createBrowserRouter([
  {
    path: "/",
    lazy: lazyPage(() => import("./App.jsx")),
  },
  {
    path: "/login",
    lazy: lazyPage(() => import("../features/auth/pages/LoginPage.jsx")),
  },
  {
    path: "/register",
    lazy: lazyPage(() => import("../features/auth/pages/RegisterPage.jsx")),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <MainLayout />,
        children: [
          {
            path: "/dashboard",
            lazy: lazyPage(() => import("../features/users/pages/DashboardPage.jsx")),
          },
          {
            path: "/profile",
            lazy: lazyPage(() => import("../features/users/pages/ProfilePage.jsx")),
          },

          // Group routes
          {
            path: "/groups/redeem",
            lazy: lazyPage(() => import("../features/groups/pages/RedeemLinkPage.jsx")),
          },
          {
            path: "/groups",
            lazy: lazyPage(() => import("../features/groups/pages/GroupsPage.jsx")),
          },
          {
            path: "/groups/create",
            lazy: lazyPage(() => import("../features/groups/pages/CreateGroupPage.jsx")),
          },
          {
            path: "/groups/discover",
            lazy: lazyPage(() => import("../features/groups/pages/DiscoverPublicGroupsPage.jsx")),
          },
          {
            path: "/groups/invitations",
            lazy: lazyPage(() => import("../features/groups/pages/PendingInvitationsPage.jsx")),
          },
          {
            path: "/groups/:groupId",
            lazy: lazyPage(() => import("../features/groups/pages/GroupDetailsPage.jsx")),
          },
          {
            path: "/groups/:groupId/chat",
            lazy: lazyPage(() => import("../features/social/GroupChatPage.jsx")),
          },
          {
            path: "/groups/:groupId/join-requests",
            lazy: lazyPage(() => import("../features/groups/pages/PendingJoinRequestsPage.jsx")),
          },
          {
            path: "/groups/:groupId/members",
            lazy: lazyPage(() => import("../features/groups/pages/GroupMembersPage.jsx")),
          },
          {
            path: "/groups/:groupId/settings",
            lazy: lazyPage(() => import("../features/groups/pages/GroupSettingsPage.jsx")),
          },

          // Trip, event, expense, location and notification routes
          {
            path: "/trips",
            lazy: lazyPage(() => import("../features/trips/pages/TripsPage.jsx")),
          },
          {
            path: "/groups/:groupId/trips",
            lazy: lazyPage(() => import("../features/trips/pages/TripsPage.jsx")),
          },
          {
            path: "/groups/:groupId/trips/create",
            lazy: lazyPage(() => import("../features/trips/pages/CreateTripPage.jsx")),
          },
          {
            path: "/trips/:tripId",
            lazy: lazyPage(() => import("../features/trips/pages/TripDetailsPage.jsx")),
          },
          {
            path: "/trips/:tripId/events",
            lazy: lazyPage(() => import("../features/events/pages/EventsPage.jsx")),
          },
          {
            path: "/trips/:tripId/events/create",
            lazy: lazyPage(() => import("../features/events/pages/CreateEventPage.jsx")),
          },
          {
            path: "/trips/:tripId/expenses",
            lazy: lazyPage(() => import("../features/expenses/pages/ExpensesPage.jsx")),
          },
          {
            path: "/trips/:tripId/expenses/create",
            lazy: lazyPage(() => import("../features/expenses/pages/AddExpensePage.jsx")),
          },
          {
            path: "/trips/:tripId/settlement",
            lazy: lazyPage(() => import("../features/expenses/pages/SettlementPage.jsx")),
          },
          {
            path: "/trips/:tripId/map",
            lazy: lazyPage(() => import("../features/location/pages/TripMapPage.jsx")),
          },
          {
            path: "/location",
            lazy: lazyPage(() => import("../features/location/pages/ExploreLocationsPage.jsx")),
          },
          {
            path: "/location/:locationId",
            lazy: lazyPage(() => import("../features/location/pages/LocationDetailsPage.jsx")),
          },
          {
            path: "/notifications",
            lazy: lazyPage(() => import("../features/notifications/pages/NotificationsPage.jsx")),
          },
        ],
      },
    ],
  },
]);

export default router;
