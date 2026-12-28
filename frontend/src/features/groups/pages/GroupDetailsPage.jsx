
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ClipboardList,
  LockKeyhole,
  Settings,
  UserCog,
  Users,
} from "lucide-react";

import { getGroupById } from "../api/groups.api.js";
import MemberList from "../components/MemberList.jsx";
import InviteUserForm from "../components/InviteUserForm.jsx";
import { useAuthStore } from "../../../../../shared/auth/authStore.js";
import { getGroupFromResponse, getGroupPermissions } from "../group.utils.js";

import "../groups.css";

function GroupDetailsPage() {
  const { groupId } = useParams();
  const user = useAuthStore((state) => state.user);

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestInFlight = useRef(false);

  const handleLoad = useCallback(async (retry = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (retry) {
      setLoading(true);
      setError("");
      setGroup(null);
    }

    try {
      const result = await getGroupById(groupId);
      setGroup(getGroupFromResponse(result));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load this group."
      );
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) handleLoad(); });
    return () => { active = false; };
  }, [handleLoad]);

  const members = Array.isArray(group?.members)
    ? group.members
    : [];
  const userId = user?._id ?? user?.id ?? user?.userId;
  const permissions = getGroupPermissions(group, userId);

  const isPrivate =
    String(group?.visibility).toLowerCase() === "private";

  return (
    <div className="groups-app">
      {/* Navigation Header */}
<div className="detail-main">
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

            <p>{loading ? "Loading this groupâ€¦" : "The group could not be loaded."}</p>
            {error && <p className="notice notice-error" role="alert">{error}</p>}
            {!loading && <button className="button button-primary" type="button" onClick={() => handleLoad(true)} disabled={loading} aria-busy={loading}>Try again</button>}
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
              {permissions.isAdmin && (
                <Link
                  className="button button-dark"
                  to={`/groups/${groupId}/join-requests`}
                >
                  <ClipboardList size={16} />
                  Manage Join Requests
                </Link>
              )}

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
            {permissions.isAdmin && (
              <InviteUserForm groupId={groupId} onSuccess={() => handleLoad()} />
            )}
          </>
        )}
      </div>

      {/* Footer */}
</div>
  );
}

export default GroupDetailsPage;
