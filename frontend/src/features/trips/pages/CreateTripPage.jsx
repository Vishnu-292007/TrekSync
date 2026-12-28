
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, MapPin, Plane } from "lucide-react";
import { createTrip } from "../api/trips.api.js";
import "./create-trip.css";

function CreateTripPage() {
  const navigate = useNavigate();
  const { groupId: routeGroupId } = useParams();

  const [groupId, setGroupId] = useState(routeGroupId || "");
  const [accessToken, setAccessToken] = useState("");
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    destination: "",
    startDate: "",
    endDate: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!groupId.trim() || !accessToken.trim()) {
      setError("Group ID and access token are required.");
      return;
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      setError("End date cannot be before start date.");
      return;
    }

    try {
      setLoading(true);

      const response = await createTrip(groupId.trim(), formData, accessToken.trim());

      if (!response.success) {
        throw new Error(response.message || "Unable to create trip.");
      }

      navigate(`/groups/${encodeURIComponent(groupId.trim())}/trips`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="create-trip-page">
      <div className="create-trip-container">
        <Link to="/trips" className="create-trip-back">
          <ArrowLeft size={18} />
          Back to Trips
        </Link>

        <section className="create-trip-heading">
          <div className="create-trip-icon">
            <Plane size={28} />
          </div>
          <p className="create-trip-eyebrow">PLAN YOUR NEXT ADVENTURE</p>
          <h1>Create a New Trip</h1>
          <p>Every great journey starts with a plan. Let's create yours.</p>
        </section>

        <form className="create-trip-form" onSubmit={handleSubmit}>
          <h2>Trip Information</h2>
          <p className="create-trip-subtitle">
            Tell us about the adventure you're planning.
          </p>

          <label htmlFor="groupId">Group ID</label>
          <input
            id="groupId"
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            placeholder="Enter your group ID"
            required
          />

          <label htmlFor="accessToken">Access Token</label>
          <input
            id="accessToken"
            type="password"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder="Enter your access token"
            required
          />

          <label htmlFor="title">Trip Title</label>
          <input
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g. Weekend in Ooty"
            required
          />

          <label htmlFor="destination">Destination</label>
          <div className="create-trip-input-icon">
            <MapPin size={18} />
            <input
              id="destination"
              name="destination"
              value={formData.destination}
              onChange={handleChange}
              placeholder="Where are you going?"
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
          />

          <div className="create-trip-date-grid">
            <div>
              <label htmlFor="startDate">Start Date</label>
              <div className="create-trip-input-icon">
                <CalendarDays size={18} />
                <input
                  id="startDate"
                  type="date"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="endDate">End Date</label>
              <div className="create-trip-input-icon">
                <CalendarDays size={18} />
                <input
                  id="endDate"
                  type="date"
                  name="endDate"
                  value={formData.endDate}
                  onChange={handleChange}
                  min={formData.startDate}
                  required
                />
              </div>
            </div>
          </div>

          {error && <p className="create-trip-error">{error}</p>}

          <button
            type="submit"
            className="create-trip-submit"
            disabled={loading}
          >
            {loading ? "Creating Trip..." : "Create Trip"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default CreateTripPage;
