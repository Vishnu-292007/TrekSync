import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Mountain, Menu, X } from "lucide-react";

import { useAuthStore } from "../../features/auth/store/auth.store.js";
import Button from "../ui/Button.jsx";

const navigationItems = [
  {
    label: "Explore",
    href: "#destinations",
  },
  {
    label: "How it works",
    href: "#how-it-works",
  },
  {
    label: "Community",
    href: "#community",
  },
];

function LandingHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const logout = useAuthStore((state) => state.logout);

  const queryClient = useQueryClient();

  function closeMenu() {
    setIsMenuOpen(false);
  }

  function handleLogout() {
    logout();
    queryClient.clear();
    closeMenu();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <nav
        aria-label="Main navigation"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-12"
      >
        <div className="flex items-center justify-between gap-4 py-4">
          <Link
            to="/"
            onClick={closeMenu}
            className="flex shrink-0 items-center gap-2 text-primary"
          >
            <Mountain size={30} aria-hidden="true" />

            <span className="font-heading text-2xl font-extrabold">
              TrekSync
            </span>
          </Link>

          {/* Desktop navigation */}
          <div className="hidden items-center gap-7 lg:flex">
            {navigationItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="
                  text-sm font-semibold text-charcoal
                  transition-colors hover:text-primary
                "
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* Desktop account actions */}
          <div className="hidden items-center gap-4 lg:flex">
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  className="text-sm font-semibold text-primary"
                >
                  Dashboard
                </Link>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
                >
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-primary"
                >
                  Log in
                </Link>

                <Link
                  to="/register"
                  className="
                    rounded-lg bg-primary px-5 py-3
                    text-sm font-semibold text-white
                    transition-colors hover:bg-primary-dark
                  "
                >
                  Join TrekSync
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            aria-label={
              isMenuOpen
                ? "Close navigation menu"
                : "Open navigation menu"
            }
            aria-expanded={isMenuOpen}
            aria-controls="landing-mobile-navigation"
            onClick={() => setIsMenuOpen((previous) => !previous)}
            className="
              inline-flex size-11 items-center
              justify-center rounded-lg border
              border-border text-primary
              transition-colors hover:bg-primary/5
              lg:hidden
            "
          >
            {isMenuOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile navigation */}
        <div
          id="landing-mobile-navigation"
          hidden={!isMenuOpen}
          className="lg:hidden"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeMenu();
            }
          }}
        >
          <div className="max-h-[calc(100dvh-80px)] overflow-y-auto border-t border-border pb-5 pt-3">
            <div className="flex flex-col gap-1">
              {navigationItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="
                    rounded-lg px-4 py-3
                    text-sm font-semibold text-charcoal
                    transition-colors
                    hover:bg-primary/5 hover:text-primary
                  "
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={closeMenu}
                    className="
                      rounded-lg bg-primary px-4 py-3
                      text-center text-sm font-semibold
                      text-white hover:bg-primary-dark
                    "
                  >
                    Dashboard
                  </Link>

                  <Button
                    variant="outline"
                    onClick={handleLogout}
                  >
                    Log out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="
                      rounded-lg border border-primary
                      px-4 py-3 text-center
                      text-sm font-semibold text-primary
                      hover:bg-primary/5
                    "
                  >
                    Log in
                  </Link>

                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="
                      rounded-lg bg-primary px-4 py-3
                      text-center text-sm font-semibold
                      text-white hover:bg-primary-dark
                    "
                  >
                    Join TrekSync
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
}

export default LandingHeader;