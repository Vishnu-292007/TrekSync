import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Plane,
} from "lucide-react";

import { createTrip } from "../api/trips.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./create-trip.css";

function getMinimumEndDate(startDate) {
  if (!startDate) return undefined;

  const date = new Date(`${startDate}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return undefined;
  }

  date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
}

function CreateTripPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { groupId } = useParams();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    destination: "",
    startDate: "",
    endDate: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const tripsPath = groupId
    ? `/groups/${encodeURIComponent(groupId)}/trips`
    : "/trips";

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => {
      const updated = {
        ...previous,
        [name]: value,
      };

      if (
        name === "startDate" &&
        updated.endDate &&
        updated.endDate <= value
      ) {
        updated.endDate = "";
      }

      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (!userId) {
      setError(
        "Unable to retrieve your account details. Please sign in again."
      );
      return;
    }

    if (!groupId?.trim()) {
      setError(
        "Please select a group before creating a trip."
      );
      return;
    }

    if (
      !formData.title.trim() ||
      !formData.destination.trim()
    ) {
      setError(
        "Trip title and destination are required."
      );
      return;
    }

    if (!formData.startDate || !formData.endDate) {
      setError("Start date and end date are required.");
      return;
    }

    const startDate = new Date(formData.startDate);
    const endDate = new Date(formData.endDate);

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime())
    ) {
      setError("Please enter valid trip dates.");
      return;
    }

    if (endDate <= startDate) {
      setError("End date must be after start date.");
      return;
    }

    try {
      setLoading(true);

      const response = await createTrip(groupId, {
        ...formData,
        title: formData.title.trim(),
        destination: formData.destination.trim(),
        description: formData.description.trim(),
      });

      if (!response?.success) {
        throw new Error(
          response?.message || "Unable to create trip."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["trips", userId, groupId],
      });

      navigate(tripsPath, {
        replace: true,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to create trip."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="create-trip-page">
      <div className="create-trip-container">
        <Link
          to={tripsPath}
          className="create-trip-back"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Back to Trips
        </Link>

        <section className="create-trip-heading">
          <div className="create-trip-icon">
            <Plane size={28} aria-hidden="true" />
          </div>

          <p className="create-trip-eyebrow">
            PLAN YOUR NEXT ADVENTURE
          </p>

          <h1>Create a New Trip</h1>

          <p>
            Every great journey starts with a plan.
            Let's create yours.
          </p>
        </section>

        <form
          className="create-trip-form"
          onSubmit={handleSubmit}
          aria-busy={loading}
        >
          <h2>Trip Information</h2>

          <p className="create-trip-subtitle">
            Tell us about the adventure you're planning.
          </p>

          {!userId && (
            <p className="create-trip-error" role="alert">
              Unable to retrieve your account details.
              Please sign out and sign in again.
            </p>
          )}

          {!groupId && (
            <p className="create-trip-error" role="alert">
              Please select a group before creating a trip.
            </p>
          )}

          <label htmlFor="title">Trip Title</label>

          <input
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g. Weekend in Ooty"
            disabled={loading}
            required
          />

          <label htmlFor="destination">Destination</label>

          <div className="create-trip-input-icon">
            <MapPin size={18} aria-hidden="true" />

            <input
              id="destination"
              name="destination"
              value={formData.destination}
              onChange={handleChange}
              placeholder="Where are you going?"
              disabled={loading}
              required
            />
          </div>

          <label htmlFor="description">Description</label>

          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe your trip..."
            rows={4}
            disabled={loading}
          />

          <div className="create-trip-date-grid">
            <div>
              <label htmlFor="startDate">Start Date</label>

              <div className="create-trip-input-icon">
                <CalendarDays
                  size={18}
                  aria-hidden="true"
                />

                <input
                  id="startDate"
                  type="date"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="endDate">End Date</label>

              <div className="create-trip-input-icon">
                <CalendarDays
                  size={18}
                  aria-hidden="true"
                />

                <input
                  id="endDate"
                  type="date"
                  name="endDate"
                  value={formData.endDate}
                  onChange={handleChange}
                  min={getMinimumEndDate(formData.startDate)}
                  disabled={loading}
                  required
                />
              </div>
            </div>
          </div>

          {error && (
            <p className="create-trip-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="create-trip-submit"
            disabled={loading || !groupId || !userId}
          >
            {loading
              ? "Creating Trip..."
              : "Create Trip"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default CreateTripPage;