import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ClipboardList,
  LockKeyhole,
  Map,
  MessagesSquare,
  Settings,
  UserCog,
  Users,
} from "lucide-react";

import { useAuthStore } from "../../../../../shared/auth/authStore.js";
import { getGroupById } from "../api/groups.api.js";
import InviteUserForm from "../components/InviteUserForm.jsx";
import MemberList from "../components/MemberList.jsx";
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
      setError("");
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

    Promise.resolve().then(() => {
      if (active) handleLoad();
    });

    return () => {
      active = false;
    };
  }, [handleLoad]);

  const members = Array.isArray(group?.members) ? group.members : [];
  const userId = user?._id ?? user?.id ?? user?.userId;
  const permissions = getGroupPermissions(group, userId);
  const isPrivate = String(group?.visibility).toLowerCase() === "private";
  const groupPath = `/groups/${encodeURIComponent(groupId)}`;

  return (
    <div className="groups-app">
      <div className="detail-main">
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
              Let&apos;s get your
              <br />
              <em>crew together.</em>
            </h1>

            <p role="status">
              {loading ? "Loading this group…" : "The group could not be loaded."}
            </p>

            {error && (
              <p className="notice notice-error" role="alert">
                {error}
              </p>
            )}

            {!loading && (
              <button
                className="button button-primary"
                type="button"
                onClick={() => handleLoad(true)}
                disabled={loading}
                aria-busy={loading}
              >
                Try again
              </button>
            )}
          </section>
        ) : (
          <>
            <div className="detail-kicker">
              <Link to="/groups">
                <ArrowLeft size={14} aria-hidden="true" />
                Back to your groups
              </Link>
              <span>GROUP PROFILE</span>
            </div>

            <section className="detail-hero">
              <div className="detail-art" aria-hidden="true">
                <div className="detail-sun" />
                <div className="detail-mountain mountain-one" />
                <div className="detail-mountain mountain-two" />
                <span>MAKE THE DAYS COUNT</span>
              </div>

              <div className="detail-content">
                <span className={`visibility-pill ${isPrivate ? "is-private" : ""}`}>
                  {isPrivate && <LockKeyhole size={12} aria-hidden="true" />}
                  {group.visibility || "Travel group"}
                </span>

                <h1>{group.name || "Travel group"}</h1>
                <p>{group.description || "The next adventure starts here."}</p>

                <div className="detail-stats">
                  <span>
                    <Users size={16} aria-hidden="true" />
                    {members.length} {members.length === 1 ? "traveller" : "travellers"}
                  </span>
                  {group.maxMembers && <span>Up to {group.maxMembers} members</span>}
                </div>
              </div>
            </section>

            <section className="my-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Map size={24} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-xl font-bold text-primary">Group trips</h2>
                  <p className="mt-1 text-sm text-muted">
                    Explore upcoming journeys, plan itineraries and manage shared expenses with your group.
                  </p>
                </div>
              </div>

              <Link className="button button-primary" to={`${groupPath}/trips`}>
                <Map size={17} aria-hidden="true" />
                View Trips
              </Link>
            </section>

            <div className="form-actions">
              {permissions.isMember && (
                <Link className="button button-primary" to={`${groupPath}/chat`}>
                  <MessagesSquare size={17} aria-hidden="true" />
                  Group chat
                </Link>
              )}
              {permissions.isAdmin && (
                <Link
                  className="button button-dark"
                  to={`${groupPath}/join-requests`}
                >
                  <ClipboardList size={16} aria-hidden="true" />
                  Manage Join Requests
                </Link>
              )}

              <Link className="button button-dark" to={`${groupPath}/members`}>
                <UserCog size={16} aria-hidden="true" />
                Manage Members
              </Link>

              <Link className="button button-primary" to={`${groupPath}/settings`}>
                <Settings size={16} aria-hidden="true" />
                Group Settings
              </Link>
            </div>

            <section className="members-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">THE PEOPLE MAKING IT HAPPEN</span>
                  <h2>Your crew</h2>
                </div>
                <span className="member-total">
                  {members.length} {members.length === 1 ? "member" : "members"}
                </span>
              </div>

              <MemberList members={members} />
            </section>

            {permissions.isAdmin && (
              <InviteUserForm groupId={groupId} onSuccess={() => handleLoad()} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default GroupDetailsPage;
