import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Pencil,
  Save,
  Trash2,
  X,
  Compass,
  Users,
  Wallet,
  Receipt,
} from "lucide-react";

import {
  getTripById,
  updateTrip,
  deleteTrip,
} from "../api/trips.api.js";

import { useAuthStore } from "../../auth/store/auth.store.js";

import "./trip-details.css";

function formatDate(date) {
  if (!date) return "Not specified";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Invalid date";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getDateInputValue(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0"),
  ].join("-");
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

function getIdentifier(value) {
  if (typeof value === "string") return value;

  return value?._id ?? value?.id ?? "";
}

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function TripDetailsPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const [formData, setFormData] = useState({});
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const tripQueryKey = ["trip", userId, tripId];

  const tripQuery = useQuery({
    queryKey: tripQueryKey,
    queryFn: async () => {
      const response = await getTripById(tripId);

      if (!response.success || !response.data) {
        throw new Error(
          response.message || "Unable to load trip."
        );
      }

      return response.data;
    },
    enabled: Boolean(userId && tripId),
    retry: false,
  });

  const trip = tripQuery.data;
  const groupId = getIdentifier(trip?.groupId);
  const busy = saving || deleting;

  const backPath = groupId
    ? `/groups/${encodeURIComponent(groupId)}/trips`
    : "/trips";

  function handleEdit() {
    setError("");
    setSuccess("");

    if (editing) {
      setEditing(false);
      return;
    }

    if (!trip) return;

    setFormData({
      title: trip.title || "",
      description: trip.description || "",
      destination: getDestination(trip.destination),
      startDate: getDateInputValue(trip.startDate),
      endDate: getDateInputValue(trip.endDate),
      status: trip.status || "planned",
    });

    setEditing(true);
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleUpdate(event) {
    event.preventDefault();

    if (busy) return;

    setError("");
    setSuccess("");

    if (
      !formData.title?.trim() ||
      !formData.destination?.trim()
    ) {
      setError("Trip title and destination are required.");
      return;
    }

    if (!formData.startDate || !formData.endDate) {
      setError("Start date and end date are required.");
      return;
    }

    if (
      new Date(formData.endDate) <=
      new Date(formData.startDate)
    ) {
      setError("End date must be after start date.");
      return;
    }

    try {
      setSaving(true);

      const response = await updateTrip(tripId, {
        ...formData,
        title: formData.title.trim(),
        description: formData.description.trim(),
        destination: formData.destination.trim(),
      });

      if (!response.success) {
        throw new Error(
          response.message || "Unable to update trip."
        );
      }

      if (response.data) {
        queryClient.setQueryData(
          tripQueryKey,
          response.data
        );
      }

      setEditing(false);
      setSuccess("Trip updated successfully!");

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: tripQueryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: ["trips", userId],
        }),
      ]);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to update trip.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (busy) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this trip?"
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setError("");
      setSuccess("");

      const response = await deleteTrip(tripId);

      if (response?.success === false) {
        throw new Error(
          response.message || "Unable to delete trip."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["trips", userId],
      });

      navigate(backPath, { replace: true });

      queryClient.removeQueries({
        queryKey: tripQueryKey,
        exact: true,
      });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to delete trip.")
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="trip-details-app">
      <main className="trip-details-main">
        <Link to={backPath} className="trip-details-back">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Trips
        </Link>

        {!userId && (
          <div className="trip-details-error" role="alert">
            Unable to retrieve your account details.
            Please sign out and sign in again.
          </div>
        )}

        {userId && tripQuery.isPending && (
          <section className="trip-details-connect">
            <h1>Trip Details</h1>

            <p role="status">
              Loading your trip details...
            </p>
          </section>
        )}

        {tripQuery.isError && (
          <div className="trip-details-error" role="alert">
            <p>
              {getErrorMessage(
                tripQuery.error,
                "Unable to load trip."
              )}
            </p>

            <button
              type="button"
              className="trip-edit-button"
              onClick={() => tripQuery.refetch()}
            >
              Try again
            </button>
          </div>
        )}

        {error && (
          <div className="trip-details-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="trip-details-success" role="status">
            {success}
          </div>
        )}

        {trip && (
          <>
            <section className="trip-details-hero">
              <div>
                <span className="trip-details-eyebrow">
                  YOUR ADVENTURE
                </span>

                <span className="trip-details-status">
                  {trip.status || "planned"}
                </span>

                <h1>{trip.title}</h1>

                <p>
                  {trip.description ||
                    "Your next adventure awaits."}
                </p>
              </div>

              <div className="trip-details-hero-icon">
                <Compass size={55} aria-hidden="true" />
              </div>
            </section>

            <section
              className="trip-details-content"
              aria-busy={busy}
            >
              <div className="trip-details-section-heading">
                <div>
                  <span className="trip-details-eyebrow">
                    TRIP OVERVIEW
                  </span>

                  <h2>Trip Information</h2>
                </div>

                <div className="trip-details-actions flex-wrap">
                  <Link to={`/trips/${encodeURIComponent(tripId)}/map`} className="trip-events-button">
                    <MapPin size={16} aria-hidden="true" /> Live map
                  </Link>
                  <Link
                    to={`/trips/${encodeURIComponent(tripId)}/events`}
                    className="trip-events-button"
                  >
                    <CalendarDays
                      size={16}
                      aria-hidden="true"
                    />
                    Events
                  </Link>

                  <Link
                    to={`/trips/${encodeURIComponent(tripId)}/expenses`}
                    className="trip-events-button"
                  >
                    <Wallet size={16} aria-hidden="true" />
                    Expenses
                  </Link>

                  <Link
                    to={`/trips/${encodeURIComponent(tripId)}/settlement`}
                    className="trip-events-button"
                  >
                    <Receipt size={16} aria-hidden="true" />
                    Settlement
                  </Link>

                  <button
                    type="button"
                    className="trip-edit-button"
                    onClick={handleEdit}
                    disabled={busy || getIdentifier(trip.createdBy) !== String(userId)}
                  >
                    {editing ? (
                      <X size={16} aria-hidden="true" />
                    ) : (
                      <Pencil size={16} aria-hidden="true" />
                    )}

                    {editing ? "Cancel" : "Edit Trip"}
                  </button>

                  <button
                    type="button"
                    className="trip-delete-button"
                    onClick={handleDelete}
                    disabled={busy || getIdentifier(trip.createdBy) !== String(userId)}
                  >
                    <Trash2 size={16} aria-hidden="true" />

                    {deleting ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>

              {editing ? (
                <form
                  className="trip-details-edit-form"
                  onSubmit={handleUpdate}
                >
                  <label htmlFor="title">Trip Title</label>

                  <input
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    disabled={busy}
                    required
                  />

                  <label htmlFor="destination">
                    Destination
                  </label>

                  <input
                    id="destination"
                    name="destination"
                    value={formData.destination}
                    onChange={handleChange}
                    disabled={busy}
                    required
                  />

                  <label htmlFor="description">
                    Description
                  </label>

                  <textarea
                    id="description"
                    name="description"
                    rows={4}
                    value={formData.description}
                    onChange={handleChange}
                    disabled={busy}
                  />

                  <label htmlFor="status">Status</label>

                  <select
                    id="status"
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    disabled={busy}
                  >
                    <option value="planned">Planned</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  <div className="trip-details-date-grid">
                    <div>
                      <label htmlFor="startDate">
                        Start Date
                      </label>

                      <input
                        id="startDate"
                        type="date"
                        name="startDate"
                        value={formData.startDate}
                        onChange={handleChange}
                        disabled={busy}
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="endDate">
                        End Date
                      </label>

                      <input
                        id="endDate"
                        type="date"
                        name="endDate"
                        value={formData.endDate}
                        min={formData.startDate}
                        onChange={handleChange}
                        disabled={busy}
                        required
                      />
                    </div>
                  </div>

                  <button
                    className="trip-save-button"
                    type="submit"
                    disabled={busy}
                  >
                    <Save size={17} aria-hidden="true" />

                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </form>
              ) : (
                <div className="trip-details-info-grid">
                  <article className="trip-details-info-card">
                    <MapPin size={22} aria-hidden="true" />

                    <span>Destination</span>

                    <strong>
                      {getDestination(trip.destination)}
                    </strong>
                  </article>

                  <article className="trip-details-info-card">
                    <CalendarDays
                      size={22}
                      aria-hidden="true"
                    />

                    <span>Start Date</span>

                    <strong>
                      {formatDate(trip.startDate)}
                    </strong>
                  </article>

                  <article className="trip-details-info-card">
                    <CalendarDays
                      size={22}
                      aria-hidden="true"
                    />

                    <span>End Date</span>

                    <strong>
                      {formatDate(trip.endDate)}
                    </strong>
                  </article>

                  <article className="trip-details-info-card">
                    <Users size={22} aria-hidden="true" />

                    <span>Travel Group</span>

                    <strong>
                      {groupId ? (
                        <Link
                          to={`/groups/${encodeURIComponent(groupId)}`}
                          className="text-primary underline"
                        >
                          View group
                        </Link>
                      ) : (
                        "Not specified"
                      )}
                    </strong>
                  </article>

                  <article className="trip-details-info-card">
                    <Compass size={22} aria-hidden="true" />

                    <span>Created By</span>

                    <strong className="break-all">
                      {trip.createdBy?.name ||
                        (getIdentifier(trip.createdBy) ===
                        String(userId)
                          ? "You"
                          : getIdentifier(trip.createdBy) ||
                            "Not specified")}
                    </strong>
                  </article>

                  <article className="trip-details-info-card">
                    <CalendarDays
                      size={22}
                      aria-hidden="true"
                    />

                    <span>Created On</span>

                    <strong>
                      {formatDate(trip.createdAt)}
                    </strong>
                  </article>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="trip-details-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default TripDetailsPage;
