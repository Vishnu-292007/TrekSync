import { Link } from "react-router-dom";
import {
  ArrowRight,
  UsersRound,
  CalendarDays,
  MapPinned,
  MessageCircle,
} from "lucide-react";

const features = [
  {
    title: "Find your people",
    description:
      "Connect with travellers who share your interests and sense of adventure.",
    icon: UsersRound,
  },
  {
    title: "Plan together",
    description:
      "Bring travel dates, destinations and itineraries into a shared space.",
    icon: CalendarDays,
  },
  {
    title: "Explore together",
    description:
      "Discover new destinations and organise meaningful group experiences.",
    icon: MapPinned,
  },
  {
    title: "Stay connected",
    description:
      "Keep your travel companions informed throughout the journey.",
    icon: MessageCircle,
  },
];

function GroupCollaboration() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-12 lg:py-24">
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="relative overflow-hidden rounded-2xl bg-secondary">
          <img
            src="/images/group-travel.webp"
            alt="A group of travellers enjoying an outdoor adventure together"
            loading="lazy"
            decoding="async"
            className="aspect-[4/5] w-full object-cover sm:aspect-[4/3] lg:aspect-[4/5]"
          />

          <div className="absolute inset-x-0 bottom-0 bg-primary-dark/90 p-6 text-white sm:p-8">
            <UsersRound size={28} aria-hidden="true" />

            <p className="mt-3 font-heading text-2xl font-bold">
              Great journeys begin with great company.
            </p>

            <p className="mt-3 text-sm leading-relaxed text-white/85">
              Different people. Shared adventures.
              Unforgettable memories.
            </p>
          </div>
        </div>

        <div>
          <p className="font-semibold text-primary">
            Built for travelling together
          </p>

          <h2 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
            More than a trip.
            <span className="block text-primary">
              A shared experience.
            </span>
          </h2>

          <p className="mt-5 leading-relaxed text-charcoal/75">
            Travelling is about more than reaching a destination.
            TrekSync brings people together to discover places,
            organise journeys and create lasting connections.
          </p>

          <div className="mt-8 space-y-6">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className="flex items-start gap-4"
                >
                  <div
                    className="
                      flex size-12 shrink-0 items-center
                      justify-center rounded-lg
                      bg-secondary/30 text-primary
                    "
                  >
                    <Icon size={24} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="font-bold">
                      {feature.title}
                    </h3>

                    <p className="mt-1 text-sm leading-relaxed text-charcoal/75">
                      {feature.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <Link
            to="/groups/discover"
            className="
              mt-8 inline-flex items-center justify-center
              gap-3 rounded-lg bg-primary px-6 py-4
              font-semibold text-white
              transition-colors hover:bg-primary-dark
            "
          >
            Find your travel group

            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default GroupCollaboration;