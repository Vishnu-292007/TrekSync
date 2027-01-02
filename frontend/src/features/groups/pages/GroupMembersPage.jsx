import { Link } from "react-router-dom";

import {
  ArrowLeft,
  Crown,
  RefreshCw,
  Shield,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import {
  removeGroupMember,
  updateGroupMemberRole,
  transferGroupOwnership,
} from "../api/groups.api.js";
import { getMemberActions } from "../group.utils.js";
import { scopedGroupPage, useGroupAction, useGroupDetails } from "../useGroups.js";

import "../groups.css";

function GroupMembersPage({ groupId, userId }) {
  const { data: group, loading, error: loadError, permissions, reload } = useGroupDetails(groupId);
  const { pending: actionId, result, error: actionError, submit, reset } = useGroupAction();
  const members = group?.members ?? [];
  const error = loadError || actionError;
  const message = result?.message;
  const busy = loading || Boolean(actionId);

  function handleRefresh() {
    reset();
    reload();
  }

  function handleRemove({ userId: id, name }) {
    if (window.confirm(`Remove ${name || id} from this group?`)) {
      submit(id, () => removeGroupMember(groupId, id));
    }
  }

  function handleRoleChange({ userId: id, name, role }) {
    const nextRole = role === "admin" ? "member" : "admin";
    if (window.confirm(`Change ${name || id} to ${nextRole}?`)) {
      submit(id, () => updateGroupMemberRole(groupId, id, nextRole));
    }
  }

  function handleTransfer({ userId: id, name }) {
    if (window.confirm(`Transfer ownership to ${name || id}? You will become an admin.`)) {
      submit(id, () => transferGroupOwnership(groupId, id));
    }
  }

  return (
    <div className="groups-app">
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

              <h1>{permissions.isAdmin ? "Manage Members" : "Group Members"}</h1>

              <p>
                See who belongs to this group and their roles.
              </p>
            </div>

            <Users size={25} />
          </div>

          {loading && <p className="notice" role="status">Loading group members…</p>}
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
                {members.length} / {group.maxMembers} members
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

                          <span className="role-badge">{member.role}</span>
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
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

const GroupMembersPageRoute = scopedGroupPage(GroupMembersPage);
export default GroupMembersPageRoute;
