import { Link } from "react-router-dom";
import {
  ArrowRight,
  MapPin,
  Mountain,
  Waves,
  Trees,
} from "lucide-react";

const destinations = [
  {
    id: "munnar",
    name: "Munnar",
    location: "Kerala, India",
    category: "Nature and relaxation",
    description:
      "Explore rolling tea plantations, misty hills and peaceful mountain trails.",
    image: "/images/munnar.webp",
    icon: Trees,
  },
  {
    id: "manali",
    name: "Manali",
    location: "Himachal Pradesh, India",
    category: "Mountain adventures",
    description:
      "Discover Himalayan landscapes, scenic valleys and exciting outdoor experiences.",
    image: "/images/manali.webp",
    icon: Mountain,
  },
  {
    id: "goa",
    name: "Goa",
    location: "India",
    category: "Coastal escapes",
    description:
      "Experience beautiful beaches, coastal culture and unforgettable sunsets.",
    image: "/images/goa.webp",
    icon: Waves,
  },
];

function FeaturedDestinations() {
  return (
    <section
      id="destinations"
      className="
        mx-auto max-w-7xl scroll-mt-32
        px-4 py-16 sm:px-6 lg:px-12
      "
    >
      <div
        className="
          mb-10 flex flex-wrap items-end
          justify-between gap-6
        "
      >
        <div className="max-w-2xl">
          <p className="font-semibold text-primary">
            Find your next adventure
          </p>

          <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
            Places worth exploring
          </h2>

          <p className="mt-4 leading-relaxed text-charcoal/75">
            From peaceful mountain escapes to vibrant coastal
            destinations, find inspiration for your next journey.
          </p>
        </div>

        <Link
          to="/groups/discover"
          className="
            inline-flex items-center gap-2
            font-semibold text-primary hover:underline
          "
        >
          Explore travel groups

          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>

      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {destinations.map((destination) => {
          const Icon = destination.icon;

          return (
            <article
              key={destination.id}
              className="
                group overflow-hidden rounded-xl
                border border-border bg-surface
              "
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                <img
                  src={destination.image}
                  alt={`Scenic landscape in ${destination.name}`}
                  loading="lazy"
                  decoding="async"
                  className="
                    h-full w-full object-cover
                    transition-transform duration-500
                    motion-safe:group-hover:scale-105
                  "
                />

                <span
                  className="
                    absolute left-4 top-4 inline-flex
                    items-center gap-2 rounded-full
                    bg-surface px-3 py-2 text-xs
                    font-semibold text-primary
                  "
                >
                  <Icon size={16} aria-hidden="true" />

                  {destination.category}
                </span>
              </div>

              <div className="p-6">
                <div className="flex items-center gap-2 text-sm text-primary">
                  <MapPin size={16} aria-hidden="true" />

                  {destination.location}
                </div>

                <h3 className="mt-3 text-2xl font-bold">
                  {destination.name}
                </h3>

                <p className="mt-3 leading-relaxed text-charcoal/75">
                  {destination.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-6 text-sm text-charcoal/70">
        Discover destination inspiration and plan your next
        adventure with fellow travellers.
      </p>
    </section>
  );
}

export default FeaturedDestinations;