
import { createBrowserRouter } from "react-router-dom";

import App from "./App.jsx";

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

const protectedElement = (element) => <RequireAuth>{element}</RequireAuth>;

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
  },
  {
    path: "/login",
    element: <AuthPage mode="login" homePath="/groups" />,
  },
  {
    path: "/register",
    element: <AuthPage mode="register" homePath="/groups" />,
  },
  {
    path: "/groups",
    element: protectedElement(<GroupsPage />),
  },
  {
    path: "/groups/create",
    element: protectedElement(<CreateGroupPage />),
  },
  {
    path: "/groups/discover",
    element: protectedElement(<DiscoverPublicGroupsPage />),
  },
  {
    path: "/groups/invitations",
    element: protectedElement(<PendingInvitationsPage />),
  },
  {
    path: "/groups/:groupId",
    element: protectedElement(<GroupDetailsPage />),
  },
  {
    path: "/groups/:groupId/join-requests",
    element: protectedElement(<PendingJoinRequestsPage />),
  },
  {
    path: "/groups/:groupId/settings",
    element: protectedElement(<GroupSettingsPage />),
  },
  {
    path: "/groups/:groupId/members",
    element: protectedElement(<GroupMembersPage />),
  },
]);

export default router;
