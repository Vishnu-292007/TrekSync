
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  Compass,
  Crown,
  RefreshCw,
  Shield,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import {
  getGroupById,
  removeGroupMember,
  updateGroupMemberRole,
  transferGroupOwnership,
} from "../api/groups.api.js";

import "../groups.css";

function GroupMembersPage() {
  const { groupId } = useParams();

  const [accessToken, setAccessToken] = useState("");
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function getError(err, fallback) {
    return (
      err.response?.data?.message ||
      err.message ||
      fallback
    );
  }

  function extractGroup(result) {
    const payload =
      result?.data?.data ?? result?.data ?? result;

    const value = payload?.group ?? payload;

    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Array.isArray(value.members)
    ) {
      throw new Error(
        "Unexpected Group Service response."
      );
    }

    return value;
  }

  async function fetchGroup(token) {
    const result = await getGroupById(
      groupId,
      token
    );

    const value = extractGroup(result);
    setGroup(value);
  }

  async function handleLoad(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");
    setGroup(null);

    try {
      await fetchGroup(accessToken.trim());
    } catch (err) {
      setError(
        getError(err, "Unable to load members.")
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      await fetchGroup(accessToken.trim());
    } catch (err) {
      setError(
        getError(err, "Unable to refresh members.")
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(member) {
    const memberId = String(member.userId);
    const confirmed = window.confirm(
      `Remove member ${memberId} from this group?`
    );

    if (!confirmed) return;

    setActionId(memberId);
    setError("");
    setMessage("");

    try {
      await removeGroupMember(
        groupId,
        memberId,
        accessToken.trim()
      );

      await fetchGroup(accessToken.trim());

      setMessage("Member removed successfully.");
    } catch (err) {
      setError(
        getError(err, "Unable to remove member.")
      );
    } finally {
      setActionId("");
    }
  }

  async function handleRoleChange(member) {
    const memberId = String(member.userId);

    const newRole =
      member.role === "admin" ? "member" : "admin";

    const confirmed = window.confirm(
      `Change member ${memberId} to ${newRole}?`
    );

    if (!confirmed) return;

    setActionId(memberId);
    setError("");
    setMessage("");

    try {
      await updateGroupMemberRole(
        groupId,
        memberId,
        newRole,
        accessToken.trim()
      );

      await fetchGroup(accessToken.trim());

      setMessage(
        `Member role changed to ${newRole}.`
      );
    } catch (err) {
      setError(
        getError(err, "Unable to change member role.")
      );
    } finally {
      setActionId("");
    }
  }

  async function handleTransfer(member) {
    const newOwnerId = String(member.userId);

    const confirmed = window.confirm(
      `Transfer group ownership to ${newOwnerId}?\n\n` +
      "You will become an admin. This changes who controls the group."
    );

    if (!confirmed) return;

    setActionId(newOwnerId);
    setError("");
    setMessage("");

    try {
      await transferGroupOwnership(
        groupId,
        newOwnerId,
        accessToken.trim()
      );

      await fetchGroup(accessToken.trim());

      setMessage(
        "Group ownership transferred successfully."
      );
    } catch (err) {
      setError(
        getError(err, "Unable to transfer ownership.")
      );
    } finally {
      setActionId("");
    }
  }

  const members = group?.members ?? [];
  const busy = loading || Boolean(actionId);

  return (
    <div className="groups-app">
      {/* Header */}
      <header className="groups-nav">
        <Link
          className="groups-brand"
          to="/groups"
        >
          <span className="brand-mark">
            <Compass size={20} />
          </span>
          <span>
            TrekSync
            <span className="brand-dot">.</span>
          </span>
        </Link>

        <Link
          className="back-link"
          to={`/groups/${groupId}`}
        >
          <ArrowLeft size={15} />
          Back to group
        </Link>
      </header>

      <main className="detail-main">
        {/* Page Heading */}
        <div className="detail-kicker">
          <Link to={`/groups/${groupId}`}>
            <ArrowLeft size={14} />
            Group details
          </Link>

          <span>MEMBER MANAGEMENT</span>
        </div>

        <section className="members-panel">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                YOUR TRAVEL COMMUNITY
              </span>

              <h1>Manage Members</h1>

              <p>
                Manage group members, assign roles,
                and transfer ownership.
              </p>
            </div>

            <Users size={25} />
          </div>

          {/* Authentication */}
          <form
            className="detail-token-form"
            onSubmit={handleLoad}
          >
            <label htmlFor="members-token">
              Development Access Token
            </label>

            <input
              id="members-token"
              type="password"
              autoComplete="off"
              value={accessToken}
              onChange={(event) => {
                setAccessToken(event.target.value);
                setGroup(null);
                setError("");
                setMessage("");
              }}
              placeholder="Enter your access token"
              required
            />

            <div className="form-actions">
              <button
                className="button button-primary"
                type="submit"
                disabled={busy}
              >
                <Users size={16} />
                {loading
                  ? "Loading..."
                  : "Load Members"}
              </button>

              {group && (
                <button
                  type="button"
                  className="button button-dark"
                  onClick={handleRefresh}
                  disabled={busy}
                >
                  <RefreshCw size={16} />
                  Refresh
                </button>
              )}
            </div>
          </form>

          {/* Feedback */}
          {error && (
            <p
              className="notice notice-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
        </section>

        {/* Group Members */}
        {group && (
          <section className="members-panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  GROUP MEMBERS
                </span>

                <h2>
                  {group.name || "Your Group"}
                </h2>
              </div>

              <span className="member-total">
                {members.length} members
              </span>
            </div>

            {members.length === 0 ? (
              <div className="empty-state">
                <Users size={25} />
                <h3>No members found</h3>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gap: "16px",
                }}
              >
                {members.map((member) => {
                  const memberId = String(
                    member.userId
                  );

                  const isOwner =
                    member.role === "owner";

                  const isAdmin =
                    member.role === "admin";

                  return (
                    <article
                      key={memberId}
                      className="group-card"
                    >
                      {/* Member Info */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          marginBottom: "12px",
                        }}
                      >
                        <span className="brand-mark">
                          {isOwner ? (
                            <Crown size={20} />
                          ) : isAdmin ? (
                            <Shield size={20} />
                          ) : (
                            <UserRound size={20} />
                          )}
                        </span>

                        <div
                          style={{
                            minWidth: 0,
                            overflowWrap: "anywhere",
                          }}
                        >
                          <h3>
                            {member.name ||
                              memberId}
                          </h3>

                          <p>
                            Role:{" "}
                            <strong>
                              {member.role}
                            </strong>
                          </p>
                        </div>
                      </div>

                      {member.joinedAt && (
                        <p>
                          Joined:{" "}
                          {new Date(
                            member.joinedAt
                          ).toLocaleDateString()}
                        </p>
                      )}

                      {/* Actions */}
                      {!isOwner && (
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-dark"
                            disabled={busy}
                            onClick={() =>
                              handleRoleChange(member)
                            }
                          >
                            <Shield size={16} />
                            {isAdmin
                              ? "Demote to Member"
                              : "Promote to Admin"}
                          </button>

                          <button
                            type="button"
                            className="button button-dark"
                            disabled={busy}
                            onClick={() =>
                              handleTransfer(member)
                            }
                          >
                            <Crown size={16} />
                            Transfer Ownership
                          </button>

                          <button
                            type="button"
                            className="button button-dark"
                            disabled={busy}
                            onClick={() =>
                              handleRemove(member)
                            }
                          >
                            <Trash2 size={16} />
                            Remove Member
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <p className="field-hint">
              Role changes and ownership transfers
              require owner permission. Member removal
              requires owner or admin permission, with
              additional restrictions for admins.
              The backend validates every action.
            </p>
          </section>
        )}
      </main>

      <footer className="groups-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default GroupMembersPage;
