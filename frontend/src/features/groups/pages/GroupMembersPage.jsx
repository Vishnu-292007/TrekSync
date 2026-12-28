
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,  Crown,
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
import { useAuthStore } from "../../../../../shared/auth/authStore.js";
import { getGroupPermissions, getMemberActions } from "../group.utils.js";

import "../groups.css";

function GroupMembersPage() {
  const { groupId } = useParams();
  const user = useAuthStore((state) => state.user);

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actionInFlight = useRef(false);
  const refreshInFlight = useRef(false);

  function getError(err, fallback) {
    return (
      err.response?.data?.message ||
      err.message ||
      fallback
    );
  }

  const fetchGroup = useCallback(async () => {
    const result = await getGroupById(groupId);
    const payload = result?.data?.data ?? result?.data ?? result;
    const value = payload?.group ?? payload;
    if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.members)) {
      throw new Error("Unexpected Group Service response.");
    }
    setGroup(value);
  }, [groupId]);

  const handleLoad = useCallback(async (retry = false) => {
    if (retry) {
      setLoading(true);
      setError("");
      setMessage("");
      setGroup(null);
    }

    try {
      await fetchGroup();
    } catch (err) {
      setError(
        getError(err, "Unable to load members.")
      );
    } finally {
      refreshInFlight.current = false;
      setLoading(false);
    }
  }, [fetchGroup]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) handleLoad(); });
    return () => { active = false; };
  }, [handleLoad]);

  async function handleRefresh() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      await fetchGroup();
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
    if (actionInFlight.current) return;
    actionInFlight.current = true;

    setActionId(memberId);
    setError("");
    setMessage("");

    try {
      await removeGroupMember(
        groupId,
        memberId
      );

      await fetchGroup();

      setMessage("Member removed successfully.");
    } catch (err) {
      setError(
        getError(err, "Unable to remove member.")
      );
    } finally {
      actionInFlight.current = false;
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
    if (actionInFlight.current) return;
    actionInFlight.current = true;

    setActionId(memberId);
    setError("");
    setMessage("");

    try {
      await updateGroupMemberRole(
        groupId,
        memberId,
        newRole
      );

      await fetchGroup();

      setMessage(
        `Member role changed to ${newRole}.`
      );
    } catch (err) {
      setError(
        getError(err, "Unable to change member role.")
      );
    } finally {
      actionInFlight.current = false;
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
    if (actionInFlight.current) return;
    actionInFlight.current = true;

    setActionId(newOwnerId);
    setError("");
    setMessage("");

    try {
      await transferGroupOwnership(
        groupId,
        newOwnerId
      );

      await fetchGroup();

      setMessage(
        "Group ownership transferred successfully."
      );
    } catch (err) {
      setError(
        getError(err, "Unable to transfer ownership.")
      );
    } finally {
      actionInFlight.current = false;
      setActionId("");
    }
  }

  const members = group?.members ?? [];
  const userId = user?._id ?? user?.id ?? user?.userId;
  const permissions = getGroupPermissions(group, userId);
  const busy = loading || Boolean(actionId);

  return (
    <div className="groups-app">
      {/* Header */}
<div className="detail-main">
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

          {loading && <p className="notice" role="status">Loading group membersâ€¦</p>}
          {!loading && <button type="button" className="button button-dark" onClick={handleRefresh} disabled={busy} aria-busy={loading}><RefreshCw size={16} />Refresh</button>}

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
              <div className="member-management-list">
                {members.map((member) => {
                  const memberId = String(
                    member.userId
                  );

                  const isOwner =
                    member.role === "owner";

                  const isAdmin =
                    member.role === "admin";
                  const actions = getMemberActions(
                    permissions.role,
                    member.role,
                    member.userId,
                    userId,
                  );

                  return (
                    <article key={memberId} className="group-card member-management-card">
                      {/* Member Info */}
                      <div className="member-management-person">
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
                      {(actions.canChangeRole || actions.canTransferOwnership || actions.canRemove) && (
                        <div className="form-actions">
                          {actions.canChangeRole && (
                            <button
                              type="button"
                              className="button button-dark"
                              disabled={busy}
                              aria-busy={actionId === memberId}
                              onClick={() => handleRoleChange(member)}
                            >
                              <Shield size={16} />
                              {isAdmin ? "Demote to Member" : "Promote to Admin"}
                            </button>
                          )}

                          {actions.canTransferOwnership && (
                            <button
                              type="button"
                              className="button button-dark"
                              disabled={busy}
                              aria-busy={actionId === memberId}
                              onClick={() => handleTransfer(member)}
                            >
                              <Crown size={16} />
                              Transfer Ownership
                            </button>
                          )}

                          {actions.canRemove && (
                            <button
                              type="button"
                              className="button button-danger"
                              disabled={busy}
                              aria-busy={actionId === memberId}
                              onClick={() => handleRemove(member)}
                            >
                              <Trash2 size={16} />
                              Remove Member
                            </button>
                          )}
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
      </div>
</div>
  );
}

export default GroupMembersPage;
