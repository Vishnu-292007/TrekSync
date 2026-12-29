
import { useRef, useState } from "react";
import { UserPlus } from "lucide-react";

import { inviteUser } from "../api/groups.api.js";

function InviteUserForm({ groupId, onSuccess }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const recipientEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || recipientEmail.length > 254) {
      setError("Enter a valid email address.");
      return;
    }

    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);

    try {
      const result = await inviteUser(groupId, recipientEmail);

      setMessage(
        result.message || "Invitation sent successfully."
      );

      setEmail("");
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
          htmlFor="invited-user-email"
        >
          Email address
        </label>

        <input
          id="invited-user-email"
          type="email"
          placeholder="traveller@example.com"
          value={email}
          onChange={(event) =>
            setEmail(event.target.value)
          }
          maxLength={254}
          required
          autoComplete="email"
        />

        <div className="field-hint">
          Enter the email address registered to the traveller you want to invite.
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
