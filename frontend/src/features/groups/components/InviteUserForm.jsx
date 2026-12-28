
import { useRef, useState } from "react";
import { UserPlus } from "lucide-react";

import { inviteUser } from "../api/groups.api.js";

function InviteUserForm({ groupId, onSuccess }) {
  const [invitedUser, setInvitedUser] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const userId = invitedUser.trim();

    // MongoDB ObjectId format validation
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) {
      setError("Enter a valid 24-character user ID.");
      return;
    }

    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);

    try {
      const result = await inviteUser(groupId, userId);

      setMessage(
        result.message || "Invitation sent successfully."
      );

      setInvitedUser("");
      onSuccess?.();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to send invitation."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <section className="members-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">
            GROW YOUR CREW
          </span>

          <h2>Invite a Traveller</h2>
        </div>
      </div>

      <form
        className="create-form"
        onSubmit={handleSubmit}
        aria-busy={loading}
      >
        <label
          className="field-label"
          htmlFor="invited-user-id"
        >
          User ID
        </label>

        <input
          id="invited-user-id"
          type="text"
          placeholder="Enter registered user's MongoDB ID"
          value={invitedUser}
          onChange={(event) =>
            setInvitedUser(event.target.value)
          }
          maxLength={24}
          required
        />

        <div className="field-hint">
          Enter the 24-character ID of the user
          you want to invite.
        </div>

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

        <div className="form-actions">
          <button
            type="submit"
            className="button button-primary"
            disabled={loading}
            aria-busy={loading}
          >
            <UserPlus size={16} />
            {loading
              ? "Sending Invitation..."
              : "Send Invitation"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default InviteUserForm;
