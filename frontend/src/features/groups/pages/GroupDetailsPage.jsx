import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ClipboardList,
  LockKeyhole,
  Map,
  Settings,
  UserCog,
  Users,
} from "lucide-react";

import { getGroupById } from "../api/groups.api.js";
import MemberList from "../components/MemberList.jsx";
import InviteUserForm from "../components/InviteUserForm.jsx";

import "../groups.css";

function GroupDetailsPage() {
  const { groupId } = useParams();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleLoad = useCallback(async (retry = false) => {
    if (retry) {
      setLoading(true);
      setError("");
      setGroup(null);
    }

    try {
      const result = await getGroupById(groupId);

      const payload =
        result?.data?.data ?? result?.data ?? result;

      const loadedGroup = payload?.group ?? payload;

      if (
        !loadedGroup ||
        typeof loadedGroup !== "object" ||
        Array.isArray(loadedGroup)
      ) {
        throw new Error(
          "The Group Service returned an unexpected response."
        );
      }

      setGroup(loadedGroup);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load this group."
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (active) handleLoad();
    });

    return () => {
      active = false;
    };
  }, [handleLoad]);

  const members = Array.isArray(group?.members)
    ? group.members
    : [];

  const isPrivate =
    String(group?.visibility).toLowerCase() === "private";

  const groupPath = `/groups/${encodeURIComponent(groupId)}`;

  return (
    <div className="groups-app">
      <main className="detail-main">
        {!group ? (
          <section className="detail-gate">
            <Link
              to="/groups"
              className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              All groups
            </Link>

            <span className="eyebrow">
              <span className="eyebrow-dot" />
              GROUP DETAILS
            </span>

            <h1>
              Let's get your
              <br />
              <em>crew together.</em>
            </h1>

            <p role="status">
              {loading
                ? "Loading this group..."
                : "The group could not be loaded."}
            </p>

            {error && (
              <p
                className="notice notice-error"
                role="alert"
              >
                {error}
              </p>
            )}

            {!loading && (
              <button
                className="button button-primary"
                type="button"
                onClick={() => handleLoad(true)}
              >
                Try again
              </button>
            )}
          </section>
        ) : (
          <>
            {/* Back Navigation */}
            <div className="detail-kicker">
              <Link to="/groups">
                <ArrowLeft size={14} aria-hidden="true" />
                Back to your groups
              </Link>

              <span>GROUP PROFILE</span>
            </div>

            {/* Group Information */}
            <section className="detail-hero">
              <div
                className="detail-art"
                aria-hidden="true"
              >
                <div className="detail-sun" />

                <div className="detail-mountain mountain-one" />

                <div className="detail-mountain mountain-two" />

                <span>MAKE THE DAYS COUNT</span>
              </div>

              <div className="detail-content">
                <span
                  className={`visibility-pill ${
                    isPrivate ? "is-private" : ""
                  }`}
                >
                  {isPrivate && (
                    <LockKeyhole
                      size={12}
                      aria-hidden="true"
                    />
                  )}

                  {group.visibility || "Travel group"}
                </span>

                <h1>
                  {group.name || "Travel group"}
                </h1>

                <p>
                  {group.description ||
                    "The next adventure starts here."}
                </p>

                <div className="detail-stats">
                  <span>
                    <Users size={16} aria-hidden="true" />

                    {members.length}{" "}

                    {members.length === 1
                      ? "traveller"
                      : "travellers"}
                  </span>

                  {group.maxMembers && (
                    <span>
                      Up to {group.maxMembers} members
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Group Trip Navigation */}
            <section className="my-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Map size={24} aria-hidden="true" />
                </span>

                <div>
                  <h2 className="text-xl font-bold text-primary">
                    Group trips
                  </h2>

                  <p className="mt-1 text-sm text-muted">
                    Explore upcoming journeys, plan
                    itineraries and manage shared expenses
                    with your group.
                  </p>
                </div>
              </div>

              <Link
                className="button button-primary"
                to={`${groupPath}/trips`}
              >
                <Map size={17} aria-hidden="true" />
                View Trips
              </Link>
            </section>

            {/* Group Management Navigation */}
            <div className="form-actions">
              <Link
                className="button button-dark"
                to={`${groupPath}/join-requests`}
              >
                <ClipboardList
                  size={16}
                  aria-hidden="true"
                />
                Manage Join Requests
              </Link>

              <Link
                className="button button-dark"
                to={`${groupPath}/members`}
              >
                <UserCog size={16} aria-hidden="true" />
                Manage Members
              </Link>

              <Link
                className="button button-primary"
                to={`${groupPath}/settings`}
              >
                <Settings size={16} aria-hidden="true" />
                Group Settings
              </Link>
            </div>

            {/* Group Members */}
            <section className="members-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    THE PEOPLE MAKING IT HAPPEN
                  </span>

                  <h2>Your crew</h2>
                </div>

                <span className="member-total">
                  {members.length}{" "}
                  {members.length === 1
                    ? "member"
                    : "members"}
                </span>
              </div>

              <MemberList members={members} />
            </section>

            {/* Invite User Form */}
            <InviteUserForm groupId={groupId} />
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="groups-footer">
        <span>TREKSYNC</span>

        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default GroupDetailsPage;