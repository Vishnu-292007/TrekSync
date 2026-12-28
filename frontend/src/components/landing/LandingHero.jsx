import { Link } from "react-router-dom";
import {
  ArrowRight,
  Compass,
  MapPin,
  UsersRound,
} from "lucide-react";

import { useAuthStore } from "../../features/auth/store/auth.store.js";

function LandingHero() {
  const user = useAuthStore((state) => state.user);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      <div
        className="
          relative isolate flex min-h-[540px]
          items-center overflow-hidden rounded-2xl
          bg-primary-dark text-white lg:min-h-[620px]
        "
      >
        <img
          src="/images/landing-hero.webp"
          alt="Travellers exploring a scenic mountain landscape"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
          fetchPriority="high"
        />

        <div
          className="
            absolute inset-0 -z-10
            bg-gradient-to-r from-black/80
            via-black/50 to-black/20
          "
          aria-hidden="true"
        />

        <div className="w-full max-w-3xl px-6 py-16 sm:px-10 lg:px-16">
          <div className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Compass size={20} aria-hidden="true" />

            Explore more. Travel together.
          </div>

          <h1
            className="
              text-4xl font-extrabold leading-tight
              sm:text-5xl lg:text-6xl
            "
          >
            {isAuthenticated
              ? `Welcome, ${user?.name || "Traveller"}`
              : "The world is better explored together."}
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            Discover extraordinary destinations, meet fellow
            travellers and turn your travel plans into
            unforgettable shared adventures.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to={isAuthenticated ? "/dashboard" : "/register"}
              className="
                inline-flex items-center justify-center
                gap-3 rounded-lg bg-accent px-6 py-4
                font-bold text-charcoal transition-colors
                hover:bg-orange-300
              "
            >
              {isAuthenticated
                ? "Go to dashboard"
                : "Start your journey"}

              <ArrowRight size={20} aria-hidden="true" />
            </Link>

            <Link
              to="/groups/discover"
              className="
                inline-flex items-center justify-center
                gap-3 rounded-lg border border-white/70
                px-6 py-4 font-semibold text-white
                transition-colors hover:bg-white/15
              "
            >
              <UsersRound size={20} aria-hidden="true" />

              Explore groups
            </Link>
          </div>

          <div
            className="
              mt-10 flex flex-wrap items-center
              gap-x-6 gap-y-3 text-sm text-white/90
            "
          >
            <span className="inline-flex items-center gap-2">
              <MapPin size={18} aria-hidden="true" />
              Discover destinations
            </span>

            <span className="inline-flex items-center gap-2">
              <UsersRound size={18} aria-hidden="true" />
              Find travel companions
            </span>

            <span className="inline-flex items-center gap-2">
              <Compass size={18} aria-hidden="true" />
              Plan together
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LandingHero;