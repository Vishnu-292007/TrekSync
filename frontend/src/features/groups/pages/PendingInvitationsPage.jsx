
import { useCallback, useEffect, useRef, useState } from "react";
import {  Check,  Mail,
  X,
} from "lucide-react";

import {
  getPendingInvitations,
  respondToInvitation,
} from "../api/groups.api.js";
import { removeGroupRecord } from "../group.utils.js";

import "../groups.css";

function PendingInvitationsPage() {
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const responseInFlight = useRef(false);
  const requestInFlight = useRef(false);

  const loadInvitations = useCallback(async (retry = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (retry) {
      setLoading(true);
      setError("");
      setMessage("");
      setLoaded(false);
    }

    try {
      const result = await getPendingInvitations();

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
      requestInFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) loadInvitations(); });
    return () => { active = false; };
  }, [loadInvitations]);

  async function handleResponse(invitationId, status) {
    if (processingId || responseInFlight.current) return;
    responseInFlight.current = true;

    setProcessingId(invitationId);
    setError("");
    setMessage("");

    try {
      const result = await respondToInvitation(
        invitationId,
        status
      );

      setInvitations((previous) => removeGroupRecord(previous, invitationId));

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
      responseInFlight.current = false;
      setProcessingId(null);
    }
  }

  return (
    <div className="groups-app">
<div className="groups-main">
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

          {loading && <p className="notice" role="status">Loading invitationsâ€¦</p>}

          {error && (
            <div className="notice notice-error" role="alert">{error} <button className="button button-primary" type="button" onClick={() => loadInvitations(true)} disabled={loading} aria-busy={loading}>Try again</button></div>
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
                  <h3>{invitation.groupId?.name || "Group Invitation"}</h3>

                  <p>
                    <strong>Group:</strong>{" "}
                    {invitation.groupId?.name || "This group is no longer available"}
                  </p>

                  {invitation.groupId?.description && <p>{invitation.groupId.description}</p>}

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
                      aria-busy={processingId === invitation._id}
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
                      aria-busy={processingId === invitation._id}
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
      </div>
</div>
  );
}

export default PendingInvitationsPage;
