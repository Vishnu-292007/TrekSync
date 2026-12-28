import { Link } from "react-router-dom";
import {
  Camera,
  BookOpen,
  Heart,
  ArrowRight,
} from "lucide-react";

import { useAuthStore } from "../../features/auth/store/auth.store.js";

const communityFeatures = [
  {
    title: "Share your adventures",
    description:
      "Capture beautiful moments and share your travel experiences with fellow explorers.",
    icon: Camera,
  },
  {
    title: "Discover travel stories",
    description:
      "Find inspiration through journeys, experiences and perspectives from other travellers.",
    icon: BookOpen,
  },
  {
    title: "Build meaningful connections",
    description:
      "Connect with people who share your passion for exploring the world.",
    icon: Heart,
  },
];

function CommunitySection() {
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  return (
    <section
      id="community"
      className="scroll-mt-32 bg-primary text-white"
    >
      <div
        className="
          mx-auto max-w-7xl px-4 py-16
          sm:px-6 lg:px-12 lg:py-24
        "
      >
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="font-semibold text-secondary">
              A community of explorers
            </p>

            <h2
              className="
                mt-3 text-3xl font-extrabold
                leading-tight sm:text-4xl lg:text-5xl
              "
            >
              Every journey has a story worth sharing.
            </h2>

            <p className="mt-5 max-w-xl leading-relaxed text-white/85">
              TrekSync is building a space for travellers
              to exchange experiences, discover inspiration
              and celebrate their adventures together.
            </p>

            <Link
              to={isAuthenticated ? "/dashboard" : "/register"}
              className="
                mt-8 inline-flex items-center
                justify-center gap-3 rounded-lg
                bg-accent px-6 py-4 font-bold
                text-charcoal transition-colors
                hover:bg-orange-300
              "
            >
              {isAuthenticated
                ? "Go to dashboard"
                : "Join the TrekSync community"}

              <ArrowRight size={20} aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-white/20">
            {communityFeatures.map((feature) => {
              const Icon = feature.icon;

              return (
                <article
                  key={feature.title}
                  className="flex items-start gap-5 py-6"
                >
                  <div
                    className="
                      flex size-14 shrink-0 items-center
                      justify-center rounded-xl
                      bg-white/10 text-secondary
                    "
                  >
                    <Icon size={26} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="text-xl font-bold">
                      {feature.title}
                    </h3>

                    <p
                      className="
                        mt-2 text-sm leading-relaxed
                        text-white/85 sm:text-base
                      "
                    >
                      {feature.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <p className="mt-8 text-sm text-white/80">
          Community features are currently under development.
        </p>
      </div>
    </section>
  );
}

export default CommunitySection;