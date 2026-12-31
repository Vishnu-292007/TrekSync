import { Link } from "react-router-dom";
import { useGroupAction } from "../useGroups.js";
import { Users, UserPlus, LockKeyhole } from "lucide-react";

import { joinGroup, sendJoinRequest } from "../api/groups.api.js";

function DiscoverGroupCard({ group }) {
  const { submit, pending, error, result } = useGroupAction();
  const groupId = group._id;
  const memberCount = group.memberCount;
  const direct = group.joinPolicy === "direct";
  const requested = !direct && group.hasPendingRequest;
  const full = memberCount >= group.maxMembers;
  const loading = Boolean(pending);
  const message = result?.message;

  return (
    <article className="group-card">
      <div className="card-topline">
        <span className="visibility-pill">
          {group.visibility === "private" && (
            <LockKeyhole size={12} />
          )}
          {group.visibility || "Public"}
        </span>

        <span className="card-symbol">
          <Users size={18} />
        </span>
      </div>

      <h3>{group.name || "Untitled group"}</h3>

      <p className="group-description">
        {group.description || "Discover this travel community."}
      </p>

      <div className="card-bottom">
        <span className="member-count">
          <Users size={14} />
          {memberCount} / {group.maxMembers} members
        </span>
      </div>

      {group.isMember ? (
        <Link className="button button-primary" to={`/groups/${groupId}`}>View group</Link>
      ) : (
        <button
          type="button"
          className="button button-primary"
          onClick={() => submit(groupId, () => direct ? joinGroup(groupId) : sendJoinRequest(groupId))}
          disabled={loading || requested || full}
          aria-busy={loading}
        >
          <UserPlus size={16} />
          {loading ? "Sending…" : requested ? "Request sent" : full ? "Group full" : direct ? "Join group" : "Request to join"}
        </button>
      )}

      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

export default DiscoverGroupCard;
