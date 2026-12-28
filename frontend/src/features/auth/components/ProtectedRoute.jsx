import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { LoaderCircle } from "lucide-react";

import { useAuthStore } from "../store/auth.store.js";

import { useAuthSessionReady } from "../../../../../shared/auth/AuthSession.jsx";

function ProtectedRoute() {
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const sessionReady = useAuthSessionReady();
  const location = useLocation();

  if (!sessionReady) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-cream px-6">
        <div
          className="flex flex-col items-center gap-4 text-primary"
          role="status"
        >
          <LoaderCircle
            size={32}
            className="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />

          <p className="text-sm font-medium">
            Restoring your session...
          </p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}

export default ProtectedRoute;