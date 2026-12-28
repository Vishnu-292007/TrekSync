import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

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
import { getMyGroups } from "../../groups/api/groups.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./trips.css";

function getTripList(result) {
  const payload = result?.data ?? result;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.trips)) return payload.trips;
  if (Array.isArray(payload?.data)) return payload.data;

  return null;
}

function getGroupList(result) {
  const payload = result?.data ?? result;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.groups)) return payload.groups;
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

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function TripsPage() {
  const navigate = useNavigate();
  const { groupId: routeGroupId } = useParams();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const groupsQuery = useQuery({
    queryKey: ["groups", "my-groups", userId],
    queryFn: async () => {
      const result = await getMyGroups();
      const groupList = getGroupList(result);

      if (!groupList) {
        throw new Error(
          "The Group Service returned an unexpected response."
        );
      }

      return groupList.filter((group) => group._id ?? group.id);
    },
    enabled: Boolean(userId),
    retry: false,
  });

  const groups = groupsQuery.data ?? [];

  const groupId =
    routeGroupId ||
    groups[0]?._id ||
    groups[0]?.id ||
    "";

  const selectedGroup = groups.find(
    (group) => String(group._id ?? group.id) === String(groupId)
  );

  const tripsQuery = useQuery({
    queryKey: ["trips", userId, groupId],
    queryFn: async () => {
      const result = await getTripsByGroup(groupId);
      const tripList = getTripList(result);

      if (!tripList) {
        throw new Error(
          "The Trip Service returned an unexpected response."
        );
      }

      return tripList;
    },
    enabled: Boolean(userId && groupId && selectedGroup),
    retry: false,
  });

  const trips = tripsQuery.data ?? [];

  const loading =
    Boolean(userId && groupsQuery.isPending) ||
    Boolean(selectedGroup && tripsQuery.isPending);

  const loaded = Boolean(
    selectedGroup && tripsQuery.isSuccess
  );

  const createTripPath = groupId
    ? `/groups/${encodeURIComponent(groupId)}/trips/create`
    : "/groups";

  function handleGroupChange(event) {
    const nextGroupId = event.target.value;

    if (nextGroupId) {
      navigate(
        `/groups/${encodeURIComponent(nextGroupId)}/trips`
      );
    }
  }

  return (
    <div className="trips-app">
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

            <a
              href="#my-trips"
              className="trips-primary-button"
            >
              <Search size={16} aria-hidden="true" />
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

        <section
          className="trips-section"
          id="my-trips"
          aria-busy={loading}
        >
          <div className="trips-section-heading">
            <div>
              <span className="trips-eyebrow">
                YOUR NEXT ADVENTURE
              </span>

              <h2>My trips</h2>
            </div>

            {loaded && (
              <span className="trips-count">
                {trips.length}{" "}
                {trips.length === 1 ? "trip" : "trips"}
              </span>
            )}
          </div>

          {!userId && (
            <div className="trips-error" role="alert">
              Unable to retrieve your account details.
              Please sign out and sign in again.
            </div>
          )}

          {groupsQuery.isError && (
            <div className="trips-error" role="alert">
              <p>
                {getErrorMessage(
                  groupsQuery.error,
                  "Unable to load your groups."
                )}
              </p>

              <button
                type="button"
                className="trips-button"
                onClick={() => groupsQuery.refetch()}
              >
                Try again
              </button>
            </div>
          )}

          {groupsQuery.isSuccess && groups.length === 0 && (
            <div className="trips-empty">
              <div className="trips-empty-icon">
                <Users size={24} aria-hidden="true" />
              </div>

              <h3>Find your travel crew first.</h3>

              <p>
                Join or create a group to start planning
                your next adventure.
              </p>

              <Link
                to="/groups"
                className="trips-button"
              >
                <Users size={17} aria-hidden="true" />
                Explore groups
              </Link>
            </div>
          )}

          {groups.length > 0 && (
            <div className="mb-6 rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="trip-group"
                    className="mb-2 block text-sm font-semibold text-charcoal"
                  >
                    Select your travel group
                  </label>

                  <select
                    id="trip-group"
                    value={selectedGroup ? groupId : ""}
                    onChange={handleGroupChange}
                    className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-charcoal"
                  >
                    {!selectedGroup && (
                      <option value="" disabled>
                        Choose a group
                      </option>
                    )}

                    {groups.map((group) => {
                      const id = group._id ?? group.id;

                      return (
                        <option key={id} value={id}>
                          {group.name || "Unnamed group"}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {selectedGroup && (
                  <Link
                    to={createTripPath}
                    className="trips-button"
                  >
                    <Plus size={17} aria-hidden="true" />
                    Create trip
                  </Link>
                )}
              </div>
            </div>
          )}

          {groupsQuery.isSuccess &&
            groups.length > 0 &&
            !selectedGroup && (
              <div className="trips-error" role="alert">
                This group is not available in your group list.
                Please select another group.
              </div>
            )}

          {loading && (
            <p
              className="py-6 text-center text-muted"
              role="status"
            >
              Loading your travel plans...
            </p>
          )}

          {selectedGroup && tripsQuery.isError && (
            <div className="trips-error" role="alert">
              <p>
                {getErrorMessage(
                  tripsQuery.error,
                  "Unable to load trips."
                )}
              </p>

              <button
                type="button"
                className="trips-button"
                onClick={() => tripsQuery.refetch()}
              >
                Try again
              </button>
            </div>
          )}

          {loaded && trips.length === 0 && (
            <div className="trips-empty">
              <div className="trips-empty-icon">
                <Compass size={24} aria-hidden="true" />
              </div>

              <h3>No trips planned yet.</h3>

              <p>
                Your next adventure starts with a plan.
                Create your first trip and get going!
              </p>

              <Link
                className="trips-button"
                to={createTripPath}
              >
                <Plus size={17} aria-hidden="true" />
                Create your first trip
              </Link>
            </div>
          )}

          {loaded && trips.length > 0 && (
            <div className="trips-grid">
              {trips.map((trip) => {
                const tripId = trip._id ?? trip.id;

                if (!tripId) return null;

                return (
                  <article
                    className="trip-card"
                    key={tripId}
                  >
                    <div className="trip-card-top">
                      <span className="trip-status">
                        {trip.status || "planned"}
                      </span>

                      <Compass size={20} aria-hidden="true" />
                    </div>

                    <h3>{trip.title || "Untitled trip"}</h3>

                    <p className="trip-description">
                      {trip.description ||
                        "Get ready for a new adventure."}
                    </p>

                    <div className="trip-info">
                      <span>
                        <MapPin size={15} aria-hidden="true" />
                        {getDestination(trip.destination)}
                      </span>

                      <span>
                        <CalendarDays size={15} aria-hidden="true" />
                        {formatDate(trip.startDate)}
                      </span>

                      <span>
                        <CalendarDays size={15} aria-hidden="true" />
                        {formatDate(trip.endDate)}
                      </span>
                    </div>

                    <Link
                      className="trip-card-link"
                      to={`/trips/${encodeURIComponent(tripId)}`}
                    >
                      View trip details
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </article>
                );
              })}

              <Link
                className="trips-new-card"
                to={createTripPath}
              >
                <span>
                  <Plus size={21} aria-hidden="true" />
                </span>

                <strong>Plan another trip</strong>

                <small>
                  There are more places to explore.
                </small>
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