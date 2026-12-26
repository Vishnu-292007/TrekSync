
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

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
  },
  {
    path: "/groups",
    element: <GroupsPage />,
  },
  {
    path: "/groups/create",
    element: <CreateGroupPage />,
  },
  {
    path: "/groups/discover",
    element: <DiscoverPublicGroupsPage />,
  },
  {
    path: "/groups/invitations",
    element: <PendingInvitationsPage />,
  },
  {
    path: "/groups/:groupId",
    element: <GroupDetailsPage />,
  },
  {
    path: "/groups/:groupId/join-requests",
    element: <PendingJoinRequestsPage />,
  },
  {
    path: "/groups/:groupId/settings",
    element: <GroupSettingsPage />,
  },
  {
    path: "/groups/:groupId/members",
    element: <GroupMembersPage />,
  },
]);

export default router;
