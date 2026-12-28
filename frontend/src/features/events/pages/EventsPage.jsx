
import { useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Compass,
  MapPin,
  Plus,
  Users,
} from "lucide-react";

import { getEventsByTrip } from "../api/events.api.js";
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

function EventsPage() {
  const { tripId: routeTripId } = useParams();
  const location = useLocation();

  const [tripId, setTripId] = useState(routeTripId || "");
const [accessToken, setAccessToken] = useState(
  location.state?.accessToken || ""
);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function handleLoadEvents(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setLoaded(false);

    try {
      const result = await getEventsByTrip(
        tripId.trim(),
        accessToken.trim()
      );

      const eventList = getEventList(result);

      if (!eventList) {
        throw new Error(
          "The Trip Service returned an unexpected response."
        );
      }

      setEvents(eventList);
      setLoaded(true);
    } catch (err) {
      setEvents([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load events."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="events-app">
      <header className="events-nav">
        <Link className="events-brand" to="/groups">
          <span className="events-brand-mark">
            <Compass size={20} />
          </span>
          <span>
            TrekSync<span className="events-brand-dot">.</span>
          </span>
        </Link>

        <span className="events-nav-context">
          YOUR TRAVEL JOURNEY
        </span>

        <Link className="events-nav-back" to="/trips">
          <CalendarDays size={15} />
          Trips
        </Link>
      </header>

      <main className="events-main">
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
              <CalendarDays size={16} />
              Explore events
            </a>
          </div>

          <div className="events-hero-art" aria-hidden="true">
            <div className="events-art-sun" />
            <div className="events-art-circle" />
            <div className="events-art-label">
              GOOD TIMES START TOGETHER
            </div>
          </div>
        </section>

        <section className="events-section" id="my-events">
          <div className="events-section-heading">
            <div>
              <span className="events-eyebrow">
                YOUR GROUP ACTIVITIES
              </span>
              <h2>Trip events</h2>
            </div>

            {loaded && (
              <span className="events-count">
                {events.length}{" "}
                {events.length === 1 ? "event" : "events"}
              </span>
            )}
          </div>

          {!loaded && (
            <form
              className="events-token-panel"
              onSubmit={handleLoadEvents}
            >
              <div className="events-token-icon">
                <CalendarDays size={20} />
              </div>

              <div className="events-token-copy">
                <strong>Connect to your events</strong>
                <span>
                  Enter your trip ID and access token
                  to view scheduled events.
                </span>
              </div>

              <label>
                <span className="sr-only">Trip ID</span>
                <input
                  type="text"
                  value={tripId}
                  onChange={(event) =>
                    setTripId(event.target.value)
                  }
                  placeholder="Enter trip ID"
                  required
                />
              </label>

              <label>
                <span className="sr-only">Access token</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={accessToken}
                  onChange={(event) =>
                    setAccessToken(event.target.value)
                  }
                  placeholder="Enter access token"
                  required
                />
              </label>

              <button
                className="events-button"
                type="submit"
                disabled={loading}
              >
                {loading ? "Loading..." : "Show events"}
                <ArrowRight size={15} />
              </button>
            </form>
          )}

          {error && (
            <div className="events-error" role="alert">
              {error}
            </div>
          )}

          {loaded && events.length === 0 && (
            <div className="events-empty">
              <div className="events-empty-icon">
                <CalendarDays size={24} />
              </div>

              <h3>No events scheduled yet.</h3>

              <p>
                Start planning activities with your group
                and make your trip more memorable.
              </p>

              <Link
                className="events-button"
                to={`/trips/${encodeURIComponent(tripId)}/events/create`}
                state={{ accessToken }}
              >
                <Plus size={17} />
                Create your first event
              </Link>
            </div>
          )}

          {loaded && events.length > 0 && (
            <div className="events-grid">
              {events.map((item) => {
                const eventId = item._id ?? item.id;

                return (
                  <article
                    className="event-card"
                    key={eventId}
                  >
                    <div className="event-card-top">
                      <span className="event-status">
                        {item.status || "Scheduled"}
                      </span>
                      <CalendarDays size={20} />
                    </div>

                    <h3>{item.title || "Untitled event"}</h3>

                    <p className="event-description">
                      {item.description ||
                        "Get ready for a memorable activity."}
                    </p>

                    <div className="event-info">
                      <span>
                        <CalendarDays size={15} />
                        {formatDate(item.startTime)}
                      </span>

                      <span>
                        <Clock size={15} />
                        {formatTime(item.startTime)}
                      </span>

                      <span>
                        <MapPin size={15} />
                        {getLocation(item.location)}
                      </span>
                    </div>

                    <Link
                      className="event-card-link"
                      to={`/events/${encodeURIComponent(eventId)}`}
                      state={{ accessToken, tripId }}
                    >
                      View event details
                      <ArrowRight size={15} />
                    </Link>
                  </article>
                );
              })}

              <Link
                className="events-new-card"
                to={`/trips/${encodeURIComponent(tripId)}/events/create`}
                state={{ accessToken }}
              >
                <span>
                  <Plus size={21} />
                </span>
                <strong>Plan another event</strong>
                <small>Make more memories together.</small>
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
