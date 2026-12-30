import { useGroupAction } from "../useGroups.js";
import { useState } from "react";
import { UserPlus } from "lucide-react";

import { inviteUser } from "../api/groups.api.js";

function InviteUserForm({ groupId, full }) {
  const [email, setEmail] = useState("");
  const { pending, error: actionError, result, submit, reset } = useGroupAction();
  const [validationError, setValidationError] = useState("");
  const loading = Boolean(pending);
  const message = result?.message;
  const error = validationError || actionError;

  function handleSubmit(event) {
    event.preventDefault();
    if (full || loading) return;
    const recipient = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient.length > 254) {
      setValidationError("Enter a valid email address.");
      return;
    }
    submit("invite", () => inviteUser(groupId, recipient), () => setEmail(""));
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
          disabled={loading || full}
          aria-describedby="invitation-hint"
          aria-invalid={Boolean(validationError)}
          onChange={(event) => {
            setEmail(event.target.value);
            setValidationError("");
            reset();
          }}
          maxLength={254}
          required
          autoComplete="email"
        />

        <div id="invitation-hint" className="field-hint">
          {full ? "This group is full." : "Enter the traveller’s registered email address."}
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
            disabled={loading || full}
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
