import {
  Link,
  NavLink,
  Outlet,
  useNavigate,
} from "react-router-dom";

import { useQueryClient } from "@tanstack/react-query";

import {
  Mountain,
  LayoutDashboard,
  UsersRound,
  Map,
  UserRound,
  LogOut,
} from "lucide-react";

import { useAuthStore } from "../features/auth/store/auth.store.js";
import Button from "../components/ui/Button.jsx";

const navigationItems = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Groups",
    path: "/groups",
    icon: UsersRound,
  },
  {
    label: "Trips",
    path: "/trips",
    icon: Map,
  },
  {
    label: "My profile",
    path: "/profile",
    icon: UserRound,
  },
];

function AppLayout() {
  const logout = useAuthStore((state) => state.logout);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  function handleLogout() {
    logout();
    queryClient.clear();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <nav
          aria-label="Main navigation"
          className="
            mx-auto flex max-w-7xl flex-wrap
            items-center justify-between gap-4
            px-4 py-4 sm:px-6 lg:px-12
          "
        >
          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-primary"
          >
            <Mountain size={30} aria-hidden="true" />

            <span className="font-heading text-2xl font-extrabold">
              TrekSync
            </span>
          </Link>

          <div
            className="
              order-last flex w-full items-center
              gap-1 overflow-x-auto
              lg:order-none lg:w-auto lg:gap-2
            "
          >
            {navigationItems.map(
              ({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  className={({ isActive }) =>
                    `
                      inline-flex shrink-0 items-center
                      gap-2 whitespace-nowrap rounded-lg
                      px-3 py-3 text-sm font-semibold
                      transition-colors
                      ${
                        isActive
                          ? "bg-primary text-white"
                          : "text-charcoal hover:bg-primary/5 hover:text-primary"
                      }
                    `
                  }
                >
                  <Icon size={18} aria-hidden="true" />

                  {label}
                </NavLink>
              )
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" />

            Log out
          </Button>
        </nav>
      </header>

      <Outlet />
    </div>
  );
}

export default AppLayout;