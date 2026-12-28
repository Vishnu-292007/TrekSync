import { Link } from "react-router-dom";
import { Mountain, ArrowUp } from "lucide-react";

import { useAuthStore } from "../../features/auth/store/auth.store.js";

const currentYear = new Date().getFullYear();

function LandingFooter() {
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches
        ? "instant"
        : "smooth",
    });
  }

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-7xl px-4 pb-6 pt-14 sm:px-6 lg:px-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-primary"
            >
              <Mountain size={30} aria-hidden="true" />

              <span className="font-heading text-2xl font-extrabold">
                TrekSync
              </span>
            </Link>

            <p className="mt-5 max-w-sm text-sm leading-relaxed text-charcoal/75">
              A collaborative travel platform built to bring
              people together, simplify travel planning and
              make every journey more meaningful.
            </p>

            <p className="mt-5 font-semibold text-primary">
              Explore more. Travel together.
            </p>
          </div>

          <div>
            <h2 className="font-bold">Explore</h2>

            <ul className="mt-5 space-y-3 text-sm text-charcoal/75">
              <li>
                <a
                  href="#destinations"
                  className="hover:text-primary hover:underline"
                >
                  Destinations
                </a>
              </li>

              <li>
                <Link
                  to="/groups/discover"
                  className="hover:text-primary hover:underline"
                >
                  Travel groups
                </Link>
              </li>

              <li>
                <a
                  href="#community"
                  className="hover:text-primary hover:underline"
                >
                  Community
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-bold">TrekSync</h2>

            <ul className="mt-5 space-y-3 text-sm text-charcoal/75">
              <li>
                <a
                  href="#how-it-works"
                  className="hover:text-primary hover:underline"
                >
                  How it works
                </a>
              </li>

              <li>
                <a
                  href="#community"
                  className="hover:text-primary hover:underline"
                >
                  Our community
                </a>
              </li>

              <li>
                <Link
                  to="/groups/discover"
                  className="hover:text-primary hover:underline"
                >
                  Find travel companions
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-bold">Your account</h2>

            <ul className="mt-5 space-y-3 text-sm text-charcoal/75">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link
                      to="/dashboard"
                      className="hover:text-primary hover:underline"
                    >
                      Dashboard
                    </Link>
                  </li>

                  <li>
                    <Link
                      to="/profile"
                      className="hover:text-primary hover:underline"
                    >
                      My profile
                    </Link>
                  </li>

                  <li>
                    <Link
                      to="/groups"
                      className="hover:text-primary hover:underline"
                    >
                      My groups
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link
                      to="/login"
                      className="hover:text-primary hover:underline"
                    >
                      Log in
                    </Link>
                  </li>

                  <li>
                    <Link
                      to="/register"
                      className="hover:text-primary hover:underline"
                    >
                      Create an account
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div
          className="
            mt-12 flex flex-wrap items-center
            justify-between gap-4 border-t
            border-border pt-6
          "
        >
          <p className="text-sm text-charcoal/75">
            © {currentYear} TrekSync. All rights reserved.
          </p>

          <button
            type="button"
            onClick={scrollToTop}
            className="
              inline-flex items-center gap-2
              rounded-lg border border-border
              px-4 py-3 text-sm font-semibold
              text-primary transition-colors
              hover:bg-primary/5
            "
          >
            Back to top

            <ArrowUp size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}

export default LandingFooter;