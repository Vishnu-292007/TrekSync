import {
  Compass,
  UsersRound,
  CalendarDays,
  Backpack,
  ArrowRight,
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Discover your destination",
    description:
      "Find inspiring places and decide where your next adventure begins.",
    icon: Compass,
  },
  {
    number: "02",
    title: "Find your travel companions",
    description:
      "Create a travel group or join people who share your interests.",
    icon: UsersRound,
  },
  {
    number: "03",
    title: "Plan your journey together",
    description:
      "Collaborate on destinations, itineraries, travel dates and budgets.",
    icon: CalendarDays,
  },
  {
    number: "04",
    title: "Make memories",
    description:
      "Explore new places together and share your travel experiences.",
    icon: Backpack,
  },
];

function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-32 bg-secondary/20"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-semibold text-primary">
            Less planning stress. More adventure.
          </p>

          <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
            How TrekSync works
          </h2>

          <p className="mt-4 leading-relaxed text-charcoal/75">
            From discovering your next destination to sharing
            unforgettable experiences, make every step of your
            journey more collaborative.
          </p>
        </div>

        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <li
                key={step.number}
                className="relative text-center"
              >
                <div
                  className="
                    relative mx-auto flex size-20
                    items-center justify-center
                    rounded-full bg-primary text-white
                  "
                >
                  <Icon size={32} aria-hidden="true" />

                  <span
                    className="
                      absolute -right-2 -top-2
                      flex size-8 items-center
                      justify-center rounded-full
                      bg-accent text-xs font-bold
                      text-charcoal
                    "
                  >
                    {step.number}
                  </span>
                </div>

                {index < steps.length - 1 && (
                  <ArrowRight
                    size={24}
                    className="
                      absolute -right-7 top-7
                      hidden text-primary/50 lg:block
                    "
                    aria-hidden="true"
                  />
                )}

                <h3 className="mt-6 text-xl font-bold">
                  {step.title}
                </h3>

                <p className="mt-3 leading-relaxed text-charcoal/75">
                  {step.description}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export default HowItWorks;