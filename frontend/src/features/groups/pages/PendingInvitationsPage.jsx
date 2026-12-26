
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Compass,
  Mail,
  X,
} from "lucide-react";

import {
  getPendingInvitations,
  respondToInvitation,
} from "../api/groups.api.js";

import "../groups.css";

function PendingInvitationsPage() {
  const [accessToken, setAccessToken] = useState("");
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadInvitations(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");
    setLoaded(false);

    try {
      const result = await getPendingInvitations(
        accessToken.trim()
      );

      const items = result?.data;

      if (!Array.isArray(items)) {
        throw new Error(
          "Unexpected invitations response format."
        );
      }

      setInvitations(items);
      setLoaded(true);
    } catch (err) {
      setInvitations([]);
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load invitations."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResponse(invitationId, status) {
    if (processingId) return;

    setProcessingId(invitationId);
    setError("");
    setMessage("");

    try {
      const result = await respondToInvitation(
        invitationId,
        status,
        accessToken.trim()
      );

      setInvitations((previous) =>
        previous.filter(
          (invitation) => invitation._id !== invitationId
        )
      );

      setMessage(
        result.message ||
        `Invitation ${status} successfully.`
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to respond to invitation."
      );
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="groups-app">
      <header className="groups-nav">
        <Link className="groups-brand" to="/groups">
          <span className="brand-mark">
            <Compass size={20} />
          </span>
          <span>
            TrekSync<span className="brand-dot">.</span>
          </span>
        </Link>

        <Link className="back-link" to="/groups">
          <ArrowLeft size={15} />
          My Groups
        </Link>
      </header>

      <main className="groups-main">
        <section className="group-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                YOUR INVITATIONS
              </span>
              <h1>Pending Invitations</h1>
              <p>
                Review invitations to join travel groups.
              </p>
            </div>
          </div>

          <form
            className="token-panel"
            onSubmit={loadInvitations}
          >
            <div className="token-icon">
              <Mail size={19} />
            </div>

            <div className="token-copy">
              <strong>Load your invitations</strong>
              <span>
                Enter your development access token.
              </span>
            </div>

            <label className="token-input-wrap">
              <span className="sr-only">
                Access token
              </span>
              <input
                type="password"
                autoComplete="off"
                value={accessToken}
                onChange={(event) =>
                  setAccessToken(event.target.value)
                }
                placeholder="Access token"
                required
              />
            </label>

            <button
              className="button button-dark"
              type="submit"
              disabled={loading || processingId !== null}
            >
              {loading
                ? "Loading..."
                : "Load Invitations"}
            </button>
          </form>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}

          {loaded && invitations.length === 0 && (
            <div className="empty-state">
              <Mail size={24} />
              <h3>No pending invitations</h3>
              <p>
                You have no group invitations waiting
                for a response.
              </p>
            </div>
          )}

          {invitations.length > 0 && (
            <div className="group-grid">
              {invitations.map((invitation) => (
                <article
                  className="group-card"
                  key={invitation._id}
                >
                  <h3>Group Invitation</h3>

                  <p>
                    <strong>Group ID:</strong>{" "}
                    {String(invitation.groupId)}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {invitation.status}
                  </p>

                  {invitation.createdAt && (
                    <p>
                      <strong>Received:</strong>{" "}
                      {new Date(
                        invitation.createdAt
                      ).toLocaleString()}
                    </p>
                  )}

                  <div className="form-actions">
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={
                        processingId !== null || loading
                      }
                      onClick={() =>
                        handleResponse(
                          invitation._id,
                          "accepted"
                        )
                      }
                    >
                      <Check size={16} />
                      Accept
                    </button>

                    <button
                      type="button"
                      className="button button-dark"
                      disabled={
                        processingId !== null || loading
                      }
                      onClick={() =>
                        handleResponse(
                          invitation._id,
                          "rejected"
                        )
                      }
                    >
                      <X size={16} />
                      Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="groups-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default PendingInvitationsPage;
