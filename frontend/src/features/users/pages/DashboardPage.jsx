import { Link } from "react-router-dom";

import {
  Compass,
  UsersRound,
  Map,
  UserRound,
  ArrowRight,
} from "lucide-react";

import { useAuthStore } from "../../auth/store/auth.store.js";

function DashboardPage() {
  const user = useAuthStore((state) => state.user);

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 lg:px-12">
      <section className="bg-primary px-8 py-12 text-white sm:px-12">
        <p className="mb-4 text-sm font-semibold tracking-widest text-secondary uppercase">
          Your travel home
        </p>

        <h1 className="text-3xl font-extrabold sm:text-5xl">
          Welcome, {user?.name || "Traveller"}.
        </h1>

        <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/85">
          Every great adventure begins with a plan.
          Where would you like to go next?
        </p>

        <Link
          to="/groups/discover"
          className="
            mt-7 inline-flex items-center gap-3
            rounded-lg bg-accent px-6 py-3
            font-semibold text-charcoal
            hover:bg-accent/85
          "
        >
          <Compass size={20} aria-hidden="true" />
          Explore travel groups
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">
          Plan your next adventure
        </h2>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <Link
            to="/groups"
            className="
              group flex items-center gap-5
              border border-border bg-surface p-6
              transition-colors hover:border-primary
            "
          >
            <div className="bg-secondary/30 p-4 text-primary">
              <UsersRound size={26} aria-hidden="true" />
            </div>

            <div className="flex-1">
              <h3 className="text-lg">My groups</h3>

              <p className="mt-1 text-sm text-charcoal/75">
                Connect with your travel companions.
              </p>
            </div>

            <ArrowRight
              size={20}
              className="text-primary"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/groups/create"
            className="
              group flex items-center gap-5
              border border-border bg-surface p-6
              transition-colors hover:border-primary
            "
          >
            <div className="bg-secondary/30 p-4 text-primary">
              <Compass size={26} aria-hidden="true" />
            </div>

            <div className="flex-1">
              <h3 className="text-lg">Create a group</h3>

              <p className="mt-1 text-sm text-charcoal/75">
                Bring your travel crew together.
              </p>
            </div>

            <ArrowRight
              size={20}
              className="text-primary"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      <section className="mt-12 grid gap-8 lg:grid-cols-2">
        <div className="border-t border-border pt-6">
          <div className="flex items-center gap-3">
            <Map
              size={24}
              className="text-primary"
              aria-hidden="true"
            />

            <h2 className="text-xl">My trips</h2>
          </div>

          <p className="mt-4 leading-relaxed text-charcoal/75">
            Explore your group journeys, organise trip
            plans, schedule events and keep track of
            shared expenses.
          </p>

          <Link
            to="/trips"
            className="
              mt-5 inline-flex items-center gap-2
              font-semibold text-primary
              hover:underline
            "
          >
            View my trips
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <div className="border-t border-border pt-6">
          <div className="flex items-center gap-3">
            <UserRound
              size={24}
              className="text-primary"
              aria-hidden="true"
            />

            <h2 className="text-xl">Your account</h2>
          </div>

          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-sm text-charcoal/75">
                Name
              </dt>

              <dd className="font-semibold">
                {user?.name || "Not available"}
              </dd>
            </div>

            <div>
              <dt className="text-sm text-charcoal/75">
                Email
              </dt>

              <dd className="break-all font-semibold">
                {user?.email || "Not available"}
              </dd>
            </div>
          </dl>

          <Link
            to="/profile"
            className="
              mt-5 inline-flex items-center gap-2
              font-semibold text-primary
              hover:underline
            "
          >
            View full profile
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}

export default DashboardPage;