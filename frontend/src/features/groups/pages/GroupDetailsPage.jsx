
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowUpRight,
  ClipboardList,
  Compass,
  LockKeyhole,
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

  const [accessToken, setAccessToken] = useState("");
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLoad(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setGroup(null);

    try {
      const result = await getGroupById(
        groupId,
        accessToken.trim()
      );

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
  }

  const members = Array.isArray(group?.members)
    ? group.members
    : [];

  const isPrivate =
    String(group?.visibility).toLowerCase() === "private";

  return (
    <div className="groups-app">
      {/* Navigation Header */}
      <header className="groups-nav">
        <Link className="groups-brand" to="/groups">
          <span className="brand-mark">
            <Compass size={20} />
          </span>

          <span>
            TrekSync
            <span className="brand-dot">.</span>
          </span>
        </Link>

        <Link className="back-link" to="/groups">
          <ArrowLeft size={15} />
          All groups
        </Link>
      </header>

      <main className="detail-main">
        {!group ? (
          /* Load Group Details */
          <section className="detail-gate">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              GROUP DETAILS
            </span>

            <h1>
              Let's get your
              <br />
              <em>crew together.</em>
            </h1>

            <p>
              Connect to the Group Service to view
              this group and its members.
            </p>

            <form
              className="detail-token-form"
              onSubmit={handleLoad}
            >
              <label htmlFor="detail-token">
                Access token
              </label>

              <input
                id="detail-token"
                type="password"
                autoComplete="off"
                value={accessToken}
                onChange={(event) =>
                  setAccessToken(event.target.value)
                }
                required
              />

              {error && (
                <p
                  className="notice notice-error"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <button
                className="button button-primary"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Loading group..."
                  : "View group"}

                <ArrowUpRight size={16} />
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* Back Navigation */}
            <div className="detail-kicker">
              <Link to="/groups">
                <ArrowLeft size={14} />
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
                    <LockKeyhole size={12} />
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
                    <Users size={16} />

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

            {/* Group Management Navigation */}
            <div className="form-actions">
              <Link
                className="button button-dark"
                to={`/groups/${groupId}/join-requests`}
              >
                <ClipboardList size={16} />
                Manage Join Requests
              </Link>

              <Link
                className="button button-dark"
                to={`/groups/${groupId}/members`}
              >
                <UserCog size={16} />
                Manage Members
              </Link>

              <Link
                className="button button-primary"
                to={`/groups/${groupId}/settings`}
              >
                <Settings size={16} />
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
                  {members.length} members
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
