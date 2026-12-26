import { createBrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import GroupsPage from "../features/groups/pages/GroupsPage.jsx";
import CreateGroupPage from "../features/groups/pages/CreateGroupPage.jsx";
import GroupDetailsPage from "../features/groups/pages/GroupDetailsPage.jsx";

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
    path: "/groups/:groupId",
    element: <GroupDetailsPage />,
  },
]);

export default router;
