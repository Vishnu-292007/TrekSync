import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Plus,
} from "lucide-react";

import { getEventsByTrip } from "../api/events.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./events.css";

function getEventList(result) {
  const payload = result?.data ?? result;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.events)) return payload.events;
  if (Array.isArray(payload?.data)) return payload.data;

  return null;
}

function formatDate(date) {
  if (!date) return "Date not specified";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Invalid date";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(date) {
  if (!date) return "Time not specified";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Time not specified";
  }

  return parsedDate.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getLocation(location) {
  if (typeof location === "string") return location;

  if (location && typeof location === "object") {
    return (
      location.name ||
      location.address ||
      location.city ||
      "Location not specified"
    );
  }

  return "Location not specified";
}

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function EventsPage() {
  const { tripId } = useParams();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const eventsQuery = useQuery({
    queryKey: ["events", userId, tripId],

    queryFn: async () => {
      const result = await getEventsByTrip(tripId);
      const eventList = getEventList(result);

      if (!eventList) {
        throw new Error(
          "The Trip Service returned an unexpected response."
        );
      }

      return eventList;
    },

    enabled: Boolean(userId && tripId),
    retry: false,
  });

  const events = eventsQuery.data ?? [];

  const loading = Boolean(
    userId && tripId && eventsQuery.isPending
  );

  const loaded = eventsQuery.isSuccess;

  const tripPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}`
    : "/trips";

  const createEventPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/events/create`
    : "/trips";

  return (
    <div className="events-app">
      <main className="events-main">
        <Link
          to={tripPath}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Trip
        </Link>

        <section className="events-hero">
          <div className="events-hero-copy">
            <span className="events-eyebrow">
              <span />
              MAKE EVERY MOMENT COUNT
            </span>

            <h1>
              Plans become
              <br />
              <em>memories.</em>
            </h1>

            <p>
              Bring your group together, organize exciting
              activities, and keep everyone updated about
              your upcoming trip events.
            </p>

            <a
              href="#my-events"
              className="events-primary-button"
            >
              <CalendarDays
                size={16}
                aria-hidden="true"
              />
              Explore events
            </a>
          </div>

          <div
            className="events-hero-art"
            aria-hidden="true"
          >
            <div className="events-art-sun" />
            <div className="events-art-circle" />

            <div className="events-art-label">
              GOOD TIMES START TOGETHER
            </div>
          </div>
        </section>

        <section
          className="events-section"
          id="my-events"
          aria-busy={loading}
        >
          <div className="events-section-heading">
            <div>
              <span className="events-eyebrow">
                YOUR GROUP ACTIVITIES
              </span>

              <h2>Trip events</h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {loaded && (
                <span className="events-count">
                  {events.length}{" "}
                  {events.length === 1
                    ? "event"
                    : "events"}
                </span>
              )}

              {loaded && tripId && (
                <Link
                  className="events-button"
                  to={createEventPath}
                >
                  <Plus size={17} aria-hidden="true" />
                  Create event
                </Link>
              )}
            </div>
          </div>

          {!userId && (
            <div className="events-error" role="alert">
              Unable to retrieve your account details.
              Please sign out and sign in again.
            </div>
          )}

          {!tripId && (
            <div className="events-error" role="alert">
              Please select a trip to view its events.

              <Link
                to="/trips"
                className="ml-2 font-semibold underline"
              >
                View trips
              </Link>
            </div>
          )}

          {loading && (
            <p
              className="py-8 text-center text-muted"
              role="status"
            >
              Loading your trip events...
            </p>
          )}

          {eventsQuery.isError && (
            <div className="events-error" role="alert">
              <p>
                {getErrorMessage(
                  eventsQuery.error,
                  "Unable to load events."
                )}
              </p>

              <button
                type="button"
                className="events-button mt-3"
                onClick={() => eventsQuery.refetch()}
                disabled={eventsQuery.isFetching}
              >
                {eventsQuery.isFetching
                  ? "Retrying..."
                  : "Try again"}
              </button>
            </div>
          )}

          {loaded && events.length === 0 && (
            <div className="events-empty">
              <div className="events-empty-icon">
                <CalendarDays
                  size={24}
                  aria-hidden="true"
                />
              </div>

              <h3>No events scheduled yet.</h3>

              <p>
                Start planning activities with your group
                and make your trip more memorable.
              </p>

              <Link
                className="events-button"
                to={createEventPath}
              >
                <Plus size={17} aria-hidden="true" />
                Create your first event
              </Link>
            </div>
          )}

          {loaded && events.length > 0 && (
            <div className="events-grid">
              {events.map((item) => {
                const eventId = item._id ?? item.id;

                if (!eventId) return null;

                return (
                  <article
                    className="event-card"
                    key={eventId}
                  >
                    <div className="event-card-top">
                      <span className="event-status">
                        {item.status || "Scheduled"}
                      </span>

                      <CalendarDays
                        size={20}
                        aria-hidden="true"
                      />
                    </div>

                    <h3>
                      {item.title || "Untitled event"}
                    </h3>

                    <p className="event-description">
                      {item.description ||
                        "Get ready for a memorable activity."}
                    </p>

                    <div className="event-info">
                      <span>
                        <CalendarDays
                          size={15}
                          aria-hidden="true"
                        />

                        {formatDate(item.startTime)}
                      </span>

                      <span>
                        <Clock
                          size={15}
                          aria-hidden="true"
                        />

                        {formatTime(item.startTime)}
                      </span>

                      <span>
                        <MapPin
                          size={15}
                          aria-hidden="true"
                        />

                        {getLocation(item.location)}
                      </span>

                      {item.endTime && (
                        <span>
                          <Clock
                            size={15}
                            aria-hidden="true"
                          />

                          Ends: {formatDate(item.endTime)}
                          {" · "}
                          {formatTime(item.endTime)}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}

              <Link
                className="events-new-card"
                to={createEventPath}
              >
                <span>
                  <Plus size={21} aria-hidden="true" />
                </span>

                <strong>Plan another event</strong>

                <small>
                  Make more memories together.
                </small>
              </Link>
            </div>
          )}
        </section>
      </main>

      <footer className="events-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default EventsPage;