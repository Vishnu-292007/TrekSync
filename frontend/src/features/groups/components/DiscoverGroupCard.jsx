
import { useRef, useState } from "react";
import { Users, UserPlus, LockKeyhole } from "lucide-react";

import { sendJoinRequest } from "../api/groups.api.js";

function DiscoverGroupCard({ group }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [requested, setRequested] = useState(false);
  const submitting = useRef(false);

  const groupId = group._id ?? group.id;

  const memberCount = Array.isArray(group.members)
    ? group.members.length
    : group.memberCount ?? 0;

  async function handleJoinRequest() {
    if (submitting.current || loading || requested) return;
    if (!groupId) {
      setError("This group has an invalid ID.");
      return;
    }

    submitting.current = true;
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const result = await sendJoinRequest(groupId);

      setRequested(true);
      setMessage(
        result.message || "Join request submitted successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to send join request."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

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
          {memberCount} members
        </span>
      </div>

      <button
        type="button"
        className="button button-primary"
        onClick={handleJoinRequest}
        disabled={loading || requested}
        aria-busy={loading}
      >
        <UserPlus size={16} />
        {loading
          ? "Sending..."
          : requested
            ? "Request Sent"
            : "Request to Join"}
      </button>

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
