
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Compass,
  MapPin,
  Plus,
  Search,
  Users,
} from "lucide-react";

import { getTripsByGroup } from "../api/trips.api.js";
import "./trips.css";

function getTripList(result) {
  const payload = result?.data ?? result;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.trips)) return payload.trips;
  if (Array.isArray(payload?.data)) return payload.data;

  return null;
}

function getDestination(destination) {
  if (typeof destination === "string") return destination;

  if (destination && typeof destination === "object") {
    return (
      destination.name ||
      destination.city ||
      destination.address ||
      "Destination not specified"
    );
  }

  return "Destination not specified";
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

function TripsPage() {
  const [groupId, setGroupId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function handleLoadTrips(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setLoaded(false);

    try {
      const result = await getTripsByGroup(
        groupId.trim(),
        accessToken.trim()
      );

      const tripList = getTripList(result);

      if (!tripList) {
        throw new Error(
          "The Trip Service returned an unexpected response."
        );
      }

      setTrips(tripList);
      setLoaded(true);
    } catch (err) {
      setTrips([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load trips."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="trips-app">
      <header className="trips-nav">
        <Link className="trips-brand" to="/groups">
          <span className="trips-brand-mark">
            <Compass size={20} />
          </span>
          <span>
            TrekSync<span className="trips-brand-dot">.</span>
          </span>
        </Link>

        <span className="trips-nav-context">
          YOUR TRAVEL JOURNEY
        </span>

        <Link className="trips-nav-back" to="/groups">
          <Users size={15} />
          Groups
        </Link>
      </header>

      <main className="trips-main">
        <section className="trips-hero">
          <div className="trips-hero-copy">
            <span className="trips-eyebrow">
              <span />
              EXPLORE YOUR JOURNEY
            </span>

            <h1>
              Every trip has
              <br />
              a <em>story.</em>
            </h1>

            <p>
              Discover your planned adventures, keep your
              travel plans organized, and make memories
              with your favourite people.
            </p>

            <a href="#my-trips" className="trips-primary-button">
              <Search size={16} />
              Explore my trips
            </a>
          </div>

          <div className="trips-hero-art" aria-hidden="true">
            <div className="trips-art-sun" />
            <div className="trips-art-mountain mountain-back" />
            <div className="trips-art-mountain mountain-front" />
            <div className="trips-art-label">
              GO WHERE YOU FEEL ALIVE
            </div>
          </div>
        </section>

        <section className="trips-section" id="my-trips">
          <div className="trips-section-heading">
            <div>
              <span className="trips-eyebrow">
                YOUR NEXT ADVENTURE
              </span>
              <h2>My trips</h2>
            </div>

            {loaded && (
              <span className="trips-count">
                {trips.length} {trips.length === 1 ? "trip" : "trips"}
              </span>
            )}
          </div>

          {!loaded && (
            <form
              className="trips-token-panel"
              onSubmit={handleLoadTrips}
            >
              <div className="trips-token-icon">
                <Compass size={20} />
              </div>

              <div className="trips-token-copy">
                <strong>Connect to your trips</strong>
                <span>
                  Enter your group ID and access token
                  to view planned trips.
                </span>
              </div>

              <label>
                <span className="sr-only">Group ID</span>
                <input
                  type="text"
                  value={groupId}
                  onChange={(event) =>
                    setGroupId(event.target.value)
                  }
                  placeholder="Enter group ID"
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
                className="trips-button"
                type="submit"
                disabled={loading}
              >
                {loading ? "Loading..." : "Show trips"}
                <ArrowRight size={15} />
              </button>
            </form>
          )}

          {error && (
            <div className="trips-error" role="alert">
              {error}
            </div>
          )}

          {loaded && trips.length === 0 && (
            <div className="trips-empty">
              <div className="trips-empty-icon">
                <Compass size={24} />
              </div>

              <h3>No trips planned yet.</h3>

              <p>
                Your next adventure starts with a plan.
                Create your first trip and get going!
              </p>

              <Link
                className="trips-button"
                to={`/groups/${encodeURIComponent(groupId)}/trips/create`}
              >
                <Plus size={17} />
                Create your first trip
              </Link>
            </div>
          )}

          {loaded && trips.length > 0 && (
            <div className="trips-grid">
              {trips.map((trip) => {
                const tripId = trip._id ?? trip.id;

                return (
                  <article
                    className="trip-card"
                    key={tripId}
                  >
                    <div className="trip-card-top">
                      <span className="trip-status">
                        {trip.status || "planned"}
                      </span>
                      <Compass size={20} />
                    </div>

                    <h3>{trip.title || "Untitled trip"}</h3>

                    <p className="trip-description">
                      {trip.description ||
                        "Get ready for a new adventure."}
                    </p>

                    <div className="trip-info">
                      <span>
                        <MapPin size={15} />
                        {getDestination(trip.destination)}
                      </span>

                      <span>
                        <CalendarDays size={15} />
                        {formatDate(trip.startDate)}
                      </span>

                      <span>
                        <CalendarDays size={15} />
                        {formatDate(trip.endDate)}
                      </span>
                    </div>

                    <Link
  className="trip-card-link"
  to={`/trips/${encodeURIComponent(tripId)}`}
  state={{ accessToken }}
>
                      View trip details
                      <ArrowRight size={15} />
                    </Link>
                  </article>
                );
              })}

              <Link
                className="trips-new-card"
                to={`/groups/${encodeURIComponent(groupId)}/trips/create`}
                state={{ accessToken }}
              >
                <span>
                  <Plus size={21} />
                </span>
                <strong>Plan another trip</strong>
                <small>There are more places to explore.</small>
              </Link>
            </div>
          )}
        </section>
      </main>

      <footer className="trips-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default TripsPage;
