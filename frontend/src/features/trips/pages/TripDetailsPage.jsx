
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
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
} from "lucide-react";

import {
  getTripById,
  updateTrip,
  deleteTrip,
} from "../api/trips.api.js";

import "./trip-details.css";

function formatDate(date) {
  if (!date) return "Not specified";

  return new Date(date).toLocaleDateString("en-IN", {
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

function TripDetailsPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [accessToken, setAccessToken] = useState(
    location.state?.accessToken || ""
  );

  const [trip, setTrip] = useState(null);
  const [formData, setFormData] = useState({});
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadTrip(event) {
    if (event) event.preventDefault();

    if (!accessToken.trim()) {
      setError("Please enter your access token.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const response = await getTripById(
        tripId,
        accessToken.trim()
      );

      if (!response.success || !response.data) {
        throw new Error(response.message || "Unable to load trip.");
      }

      setTrip(response.data);
      setFormData({
        title: response.data.title || "",
        description: response.data.description || "",
        destination: getDestination(response.data.destination),
        startDate: getDateInputValue(response.data.startDate),
        endDate: getDateInputValue(response.data.endDate),
        status: response.data.status || "planned",
      });

      setLoaded(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load trip."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (location.state?.accessToken) {
      loadTrip();
    }
  }, [tripId]);

  function handleChange(event) {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
  }

  async function handleUpdate(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (
      !formData.startDate ||
      !formData.endDate ||
      new Date(formData.endDate) <= new Date(formData.startDate)
    ) {
      setError("End date must be after start date.");
      return;
    }

    try {
      setLoading(true);

      const response = await updateTrip(
        tripId,
        formData,
        accessToken.trim()
      );

      setTrip(response.data);
      setEditing(false);
      setSuccess("Trip updated successfully!");
      await loadTrip();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to update trip."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this trip?"
    );

    if (!confirmed) return;

    try {
      setLoading(true);
      setError("");

      await deleteTrip(tripId, accessToken.trim());

      navigate("/trips");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to delete trip."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="trip-details-app">
      <header className="trip-details-nav">
        <Link to="/trips" className="trip-details-brand">
          <span className="trip-details-brand-icon">
            <Compass size={20} />
          </span>
          TrekSync<span>.</span>
        </Link>

        <Link to="/groups" className="trip-details-groups">
          <Users size={16} />
          Groups
        </Link>
      </header>

      <main className="trip-details-main">
        <Link to="/trips" className="trip-details-back">
          <ArrowLeft size={17} />
          Back to Trips
        </Link>

        {!loaded && (
          <section className="trip-details-connect">
            <h1>Trip Details</h1>
            <p>Enter your access token to view this trip.</p>

            <form onSubmit={loadTrip}>
              <label htmlFor="detailsToken">Access Token</label>
              <input
                id="detailsToken"
                type="password"
                value={accessToken}
                onChange={(event) =>
                  setAccessToken(event.target.value)
                }
                placeholder="Enter your access token"
                required
              />

              <button type="submit" disabled={loading}>
                {loading ? "Loading..." : "View Trip"}
              </button>
            </form>
          </section>
        )}

        {error && (
          <div className="trip-details-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="trip-details-success">
            {success}
          </div>
        )}

        {loaded && trip && (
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
                <Compass size={55} />
              </div>
            </section>

            <section className="trip-details-content">
              <div className="trip-details-section-heading">
                <div>
                  <span className="trip-details-eyebrow">
                    TRIP OVERVIEW
                  </span>
                  <h2>Trip Information</h2>
                </div>

                <div className="trip-details-actions">
                    <Link
                    to={`/trips/${encodeURIComponent(tripId)}/events`}
                     state={{ accessToken }}
                    className="trip-events-button"
>
  <CalendarDays size={16} />
  Events
</Link>
                  <button
                    className="trip-edit-button"
                    onClick={() => {
                      setEditing(!editing);
                      setError("");
                      setSuccess("");
                    }}
                  >
                    {editing ? <X size={16} /> : <Pencil size={16} />}
                    {editing ? "Cancel" : "Edit Trip"}
                  </button>

                  <button
                    className="trip-delete-button"
                    onClick={handleDelete}
                    disabled={loading}
                  >
                    <Trash2 size={16} />
                    Delete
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
                    required
                  />

                  <label htmlFor="destination">Destination</label>
                  <input
                    id="destination"
                    name="destination"
                    value={formData.destination}
                    onChange={handleChange}
                    required
                  />

                  <label htmlFor="description">Description</label>
                  <textarea
                    id="description"
                    name="description"
                    rows={4}
                    value={formData.description}
                    onChange={handleChange}
                  />

                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                  >
                    <option value="planned">Planned</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  <div className="trip-details-date-grid">
                    <div>
                      <label htmlFor="startDate">Start Date</label>
                      <input
                        id="startDate"
                        type="date"
                        name="startDate"
                        value={formData.startDate}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="endDate">End Date</label>
                      <input
                        id="endDate"
                        type="date"
                        name="endDate"
                        value={formData.endDate}
                        min={formData.startDate}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  </div>

                  <button
                    className="trip-save-button"
                    type="submit"
                    disabled={loading}
                  >
                    <Save size={17} />
                    {loading ? "Saving..." : "Save Changes"}
                  </button>
                </form>
              ) : (
                <div className="trip-details-info-grid">
                  <article className="trip-details-info-card">
                    <MapPin size={22} />
                    <span>Destination</span>
                    <strong>
                      {getDestination(trip.destination)}
                    </strong>
                  </article>

                  <article className="trip-details-info-card">
                    <CalendarDays size={22} />
                    <span>Start Date</span>
                    <strong>{formatDate(trip.startDate)}</strong>
                  </article>

                  <article className="trip-details-info-card">
                    <CalendarDays size={22} />
                    <span>End Date</span>
                    <strong>{formatDate(trip.endDate)}</strong>
                  </article>

                  <article className="trip-details-info-card">
                    <Users size={22} />
                    <span>Group ID</span>
                    <strong>{trip.groupId}</strong>
                  </article>

                  <article className="trip-details-info-card">
                    <Compass size={22} />
                    <span>Created By</span>
                    <strong>{trip.createdBy}</strong>
                  </article>

                  <article className="trip-details-info-card">
                    <CalendarDays size={22} />
                    <span>Created On</span>
                    <strong>{formatDate(trip.createdAt)}</strong>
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
