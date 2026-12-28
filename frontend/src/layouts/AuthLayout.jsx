import { Link } from "react-router-dom";
import { Mountain, Compass, UsersRound } from "lucide-react";

function AuthLayout({ title, description, children, footer }) {
  return (
    <main className="min-h-dvh bg-cream lg:grid lg:grid-cols-2">
      {/* Desktop travel experience */}
      <section
        className="
          relative isolate hidden min-h-dvh
          flex-col justify-between overflow-hidden
          bg-primary-dark p-12 text-white
          lg:flex xl:p-16
        "
      >
        {/* Background photograph */}
        <div
          aria-hidden="true"
          className="
            absolute inset-0 -z-20
            bg-[url('/images/landing-hero.webp')]
            bg-cover bg-center
          "
        />

        {/* Dark overlay */}
        <div
          aria-hidden="true"
          className="
            absolute inset-0 -z-10
            bg-linear-to-b
            from-black/65 via-black/65 to-black/85
          "
        />

        {/* Brand */}
        <Link
          to="/"
          className="flex w-fit items-center gap-3"
        >
          <Mountain size={32} aria-hidden="true" />

          <span className="font-heading text-2xl font-extrabold">
            TrekSync
          </span>
        </Link>

        {/* Travel introduction */}
        <div className="max-w-lg py-12">
          <div
            className="
              mb-6 inline-flex items-center gap-2
              rounded-full border border-white/30
              bg-black/20 px-4 py-2
              text-sm font-semibold text-white
            "
          >
            <Compass
              size={18}
              className="text-accent"
              aria-hidden="true"
            />

            Explore together
          </div>

          <h2 className="text-5xl font-extrabold leading-tight xl:text-6xl">
            Great journeys begin with great company.
          </h2>

          <p className="mt-6 text-lg leading-relaxed text-white/90">
            Discover new places, meet fellow travellers,
            and turn shared plans into unforgettable memories.
          </p>

          <div className="mt-10 space-y-5">
            <div className="flex items-center gap-4">
              <div
                className="
                  flex size-12 shrink-0 items-center
                  justify-center rounded-xl
                  border border-white/20 bg-black/25
                "
              >
                <Compass
                  className="text-accent"
                  size={24}
                  aria-hidden="true"
                />
              </div>

              <span className="font-medium">
                Discover your next adventure
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div
                className="
                  flex size-12 shrink-0 items-center
                  justify-center rounded-xl
                  border border-white/20 bg-black/25
                "
              >
                <UsersRound
                  className="text-accent"
                  size={24}
                  aria-hidden="true"
                />
              </div>

              <span className="font-medium">
                Travel with people who share your interests
              </span>
            </div>
          </div>
        </div>

        <p className="border-t border-white/25 pt-6 text-sm text-white/85">
          More than a destination. A shared experience.
        </p>
      </section>

      {/* Authentication form */}
      <section
        className="
          flex min-h-dvh flex-col justify-center
          px-6 py-10 sm:px-12 lg:px-16
        "
      >
        <div className="mx-auto w-full max-w-md">
          {/* Mobile brand */}
          <Link
            to="/"
            className="
              mb-10 flex w-fit items-center gap-2
              text-primary lg:hidden
            "
          >
            <Mountain size={28} aria-hidden="true" />

            <span className="font-heading text-2xl font-extrabold">
              TrekSync
            </span>
          </Link>

          <header className="mb-8">
            <p
              className="
                mb-3 text-sm font-bold uppercase
                tracking-widest text-primary
              "
            >
              Your next adventure awaits
            </p>

            <h1 className="text-3xl font-extrabold text-charcoal sm:text-4xl">
              {title}
            </h1>

            <p className="mt-3 leading-relaxed text-charcoal/75">
              {description}
            </p>
          </header>

          {children}

          {footer && (
            <div className="mt-8 border-t border-border pt-6 text-center text-sm">
              {footer}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default AuthLayout;