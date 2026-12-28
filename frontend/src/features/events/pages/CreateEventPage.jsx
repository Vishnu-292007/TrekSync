import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Plus,
} from "lucide-react";

import { createEvent } from "../api/events.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./create-event.css";

function CreateEventPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    location: "",
    eventDate: "",
    startTime: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const eventsPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/events`
    : "/trips";

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!userId) {
      setError(
        "Unable to retrieve your account details. Please sign in again."
      );
      return;
    }

    if (!tripId) {
      setError("Please select a trip before creating an event.");
      return;
    }

    if (!formData.title.trim()) {
      setError("Event title is required.");
      return;
    }

    if (!formData.location.trim()) {
      setError("Event location is required.");
      return;
    }

    if (!formData.eventDate || !formData.startTime) {
      setError("Event date and start time are required.");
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

    try {
      setLoading(true);

      const response = await createEvent(
        tripId,
        eventData
      );

      if (response?.success === false) {
        throw new Error(
          response.message || "Unable to create event."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["events", userId, tripId],
      });

      navigate(eventsPath, {
        replace: true,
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
      <main className="create-event-main">
        <Link
          to={eventsPath}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Events
        </Link>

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
              <CalendarDays
                size={23}
                aria-hidden="true"
              />
            </div>

            <div>
              <h2>Event information</h2>

              <p>
                Fill in the details to schedule your event.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            aria-busy={loading}
          >
            {!userId && (
              <div
                className="create-event-error"
                role="alert"
              >
                Unable to retrieve your account details.
                Please sign out and sign in again.
              </div>
            )}

            {!tripId && (
              <div
                className="create-event-error"
                role="alert"
              >
                Please select a trip before creating an event.
              </div>
            )}

            <div className="create-event-field">
              <label htmlFor="event-title">
                Event Title
              </label>

              <input
                id="event-title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Sunrise Trekking"
                maxLength={100}
                disabled={loading}
                required
              />
            </div>

            <div className="create-event-field">
              <label htmlFor="event-description">
                Description
              </label>

              <textarea
                id="event-description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe your event..."
                rows={4}
                disabled={loading}
              />
            </div>

            <div className="create-event-field">
              <label htmlFor="event-location">
                <MapPin size={15} aria-hidden="true" />
                Location
              </label>

              <input
                id="event-location"
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="Enter event location"
                disabled={loading}
                required
              />
            </div>

            <div className="create-event-form-row">
              <div className="create-event-field">
                <label htmlFor="event-date">
                  <CalendarDays
                    size={15}
                    aria-hidden="true"
                  />
                  Event Date
                </label>

                <input
                  id="event-date"
                  type="date"
                  name="eventDate"
                  value={formData.eventDate}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="create-event-field">
                <label htmlFor="event-time">
                  <Clock
                    size={15}
                    aria-hidden="true"
                  />
                  Start Time
                </label>

                <input
                  id="event-time"
                  type="time"
                  name="startTime"
                  value={formData.startTime}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            <p className="mb-4 text-sm text-muted">
              Event date and time use your device's local
              time zone.
            </p>

            {error && (
              <div
                className="create-event-error"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="create-event-actions">
              <Link
                to={eventsPath}
                className="create-event-cancel"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={loading || !tripId || !userId}
              >
                <Plus size={17} aria-hidden="true" />

                {loading
                  ? "Creating..."
                  : "Create Event"}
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