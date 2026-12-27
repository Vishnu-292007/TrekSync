
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Compass,
  MapPin,
  Plus,
} from "lucide-react";

import { createEvent } from "../api/events.api.js";
import "./create-event.css";

function CreateEventPage() {
  const { tripId: routeTripId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [tripId, setTripId] = useState(routeTripId || "");
  const [accessToken, setAccessToken] = useState(
    location.state?.accessToken || ""
  );

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    location: "",
    eventDate: "",
    startTime: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!tripId.trim() || !accessToken.trim()) {
      setError("Trip ID and access token are required.");
      return;
    }

    const startDateTime = new Date(
      `${formData.eventDate}T${formData.startTime}`
    );

    if (Number.isNaN(startDateTime.getTime())) {
      setError("Please enter a valid event date and time.");
      return;
    }

    const eventData = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      location: {
        name: formData.location.trim(),
      },
      startTime: startDateTime.toISOString(),
    };

    setLoading(true);

    try {
      await createEvent(tripId.trim(), eventData, accessToken.trim());

      navigate(`/trips/${encodeURIComponent(tripId)}/events`, {
        state: { accessToken: accessToken.trim() },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to create event."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="create-event-app">
      <header className="create-event-nav">
        <Link to="/trips" className="create-event-brand">
          <span className="create-event-brand-mark">
            <Compass size={20} />
          </span>
          <span>
            TrekSync<span>.</span>
          </span>
        </Link>

        <span className="create-event-nav-context">
          PLAN YOUR MOMENTS
        </span>

        <Link
          to={`/trips/${encodeURIComponent(tripId)}/events`}
          state={{ accessToken }}
          className="create-event-back"
        >
          <ArrowLeft size={16} />
          Events
        </Link>
      </header>

      <main className="create-event-main">
        <section className="create-event-heading">
          <span className="create-event-eyebrow">
            <span />
            MAKE IT MEMORABLE
          </span>

          <h1>
            Create a new
            <br />
            <em>event.</em>
          </h1>

          <p>
            Bring everyone together and plan something
            special for your trip.
          </p>
        </section>

        <section className="create-event-card">
          <div className="create-event-card-heading">
            <div className="create-event-icon">
              <CalendarDays size={23} />
            </div>

            <div>
              <h2>Event information</h2>
              <p>Fill in the details to schedule your event.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="create-event-field">
              <label htmlFor="event-trip-id">Trip ID</label>
              <input
                id="event-trip-id"
                type="text"
                value={tripId}
                onChange={(event) => setTripId(event.target.value)}
                placeholder="Enter trip ID"
                required
              />
            </div>

            <div className="create-event-field">
              <label htmlFor="event-access-token">Access Token</label>
              <input
                id="event-access-token"
                type="password"
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                placeholder="Enter access token"
                autoComplete="off"
                required
              />
            </div>

            <div className="create-event-field">
              <label htmlFor="event-title">Event Title</label>
              <input
                id="event-title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Sunrise Trekking"
                maxLength={100}
                required
              />
            </div>

            <div className="create-event-field">
              <label htmlFor="event-description">Description</label>
              <textarea
                id="event-description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe your event..."
                rows={4}
              />
            </div>

            <div className="create-event-field">
              <label htmlFor="event-location">
                <MapPin size={15} />
                Location
              </label>
              <input
                id="event-location"
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="Enter event location"
                required
              />
            </div>

            <div className="create-event-form-row">
              <div className="create-event-field">
                <label htmlFor="event-date">
                  <CalendarDays size={15} />
                  Event Date
                </label>
                <input
                  id="event-date"
                  type="date"
                  name="eventDate"
                  value={formData.eventDate}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="create-event-field">
                <label htmlFor="event-time">
                  <Clock size={15} />
                  Start Time
                </label>
                <input
                  id="event-time"
                  type="time"
                  name="startTime"
                  value={formData.startTime}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            {error && (
              <div className="create-event-error" role="alert">
                {error}
              </div>
            )}

            <div className="create-event-actions">
              <Link
                to={`/trips/${encodeURIComponent(tripId)}/events`}
                state={{ accessToken }}
                className="create-event-cancel"
              >
                Cancel
              </Link>

              <button type="submit" disabled={loading}>
                <Plus size={17} />
                {loading ? "Creating..." : "Create Event"}
              </button>
            </div>
          </form>
        </section>
      </main>

      <footer className="create-event-footer">
        TREKSYNC · GO TOGETHER. GO FURTHER.
      </footer>
    </div>
  );
}

export default CreateEventPage;
