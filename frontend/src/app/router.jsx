import { createBrowserRouter } from "react-router-dom";

import ProtectedRoute from "../features/auth/components/ProtectedRoute.jsx";
import AppLayout from "../layouts/AppLayout.jsx";

function lazyPage(importPage) {
  return async () => {
    const module = await importPage();

    return {
      Component: module.default,
    };
  };
}

const router = createBrowserRouter([
  // Public routes
  {
    path: "/",
    lazy: lazyPage(() => import("./App.jsx")),
  },
  {
    path: "/login",
    lazy: lazyPage(() =>
      import("../features/auth/pages/LoginPage.jsx")
    ),
  },
  {
    path: "/register",
    lazy: lazyPage(() =>
      import("../features/auth/pages/RegisterPage.jsx")
    ),
  },

  // Protected routes
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          // User routes
          {
            path: "/dashboard",
            lazy: lazyPage(() =>
              import("../features/users/pages/DashboardPage.jsx")
            ),
          },
          {
            path: "/profile",
            lazy: lazyPage(() =>
              import("../features/users/pages/ProfilePage.jsx")
            ),
          },

          // Group routes
          {
            path: "/groups",
            lazy: lazyPage(() =>
              import("../features/groups/pages/GroupsPage.jsx")
            ),
          },
          {
            path: "/groups/create",
            lazy: lazyPage(() =>
              import("../features/groups/pages/CreateGroupPage.jsx")
            ),
          },
          {
            path: "/groups/discover",
            lazy: lazyPage(() =>
              import("../features/groups/pages/DiscoverPublicGroupsPage.jsx")
            ),
          },
          {
            path: "/groups/invitations",
            lazy: lazyPage(() =>
              import("../features/groups/pages/PendingInvitationsPage.jsx")
            ),
          },
          {
            path: "/groups/:groupId",
            lazy: lazyPage(() =>
              import("../features/groups/pages/GroupDetailsPage.jsx")
            ),
          },
          {
            path: "/groups/:groupId/join-requests",
            lazy: lazyPage(() =>
              import("../features/groups/pages/PendingJoinRequestsPage.jsx")
            ),
          },
          {
            path: "/groups/:groupId/settings",
            lazy: lazyPage(() =>
              import("../features/groups/pages/GroupSettingsPage.jsx")
            ),
          },
          {
            path: "/groups/:groupId/members",
            lazy: lazyPage(() =>
              import("../features/groups/pages/GroupMembersPage.jsx")
            ),
          },

          // Trip routes
          {
            path: "/trips",
            lazy: lazyPage(() =>
              import("../features/trips/pages/TripsPage.jsx")
            ),
          },
          {
            path: "/groups/:groupId/trips",
            lazy: lazyPage(() =>
              import("../features/trips/pages/TripsPage.jsx")
            ),
          },
          {
            path: "/groups/:groupId/trips/create",
            lazy: lazyPage(() =>
              import("../features/trips/pages/CreateTripPage.jsx")
            ),
          },
          {
            path: "/trips/:tripId",
            lazy: lazyPage(() =>
              import("../features/trips/pages/TripDetailsPage.jsx")
            ),
          },

          // Event routes
          {
            path: "/trips/:tripId/events",
            lazy: lazyPage(() =>
              import("../features/events/pages/EventsPage.jsx")
            ),
          },
          {
            path: "/trips/:tripId/events/create",
            lazy: lazyPage(() =>
              import("../features/events/pages/CreateEventPage.jsx")
            ),
          },

          // Expense routes
          {
            path: "/trips/:tripId/expenses",
            lazy: lazyPage(() =>
              import("../features/expenses/pages/ExpensesPage.jsx")
            ),
          },
          {
            path: "/trips/:tripId/expenses/create",
            lazy: lazyPage(() =>
              import("../features/expenses/pages/AddExpensePage.jsx")
            ),
          },

          // Settlement route
          {
            path: "/trips/:tripId/settlement",
            lazy: lazyPage(() =>
              import("../features/expenses/pages/SettlementPage.jsx")
            ),
          },
        ],
      },
    ],
  },
]);

export default router;