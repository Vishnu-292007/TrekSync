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
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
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
        ],
      },
    ],
  },
]);

export default router;