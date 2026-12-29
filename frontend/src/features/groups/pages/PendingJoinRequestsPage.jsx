
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {  Check,  Users,
  X,
} from "lucide-react";

import {
  getPendingJoinRequests,
  respondToJoinRequest,
} from "../api/groups.api.js";
import { removeGroupRecord } from "../group.utils.js";

import "../groups.css";

function PendingJoinRequestsPage() {
  const { groupId } = useParams();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const responseInFlight = useRef(false);
  const requestInFlight = useRef(false);

  const handleLoadRequests = useCallback(async (retry = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (retry) {
      setLoading(true);
      setError("");
      setMessage("");
      setLoaded(false);
      setRequests([]);
    }

    try {
      const result = await getPendingJoinRequests(groupId);

      const requestList = Array.isArray(result.data)
        ? result.data
        : result.data?.requests;

      if (!Array.isArray(requestList)) {
        throw new Error("Unexpected join requests response.");
      }

      setRequests(requestList);
      setLoaded(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load pending requests."
      );
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) handleLoadRequests(); });
    return () => { active = false; };
  }, [handleLoadRequests]);

  async function handleRespond(requestId, status) {
    if (processingId || responseInFlight.current) return;
    responseInFlight.current = true;

    setProcessingId(requestId);
    setError("");
    setMessage("");

    try {
      const result = await respondToJoinRequest(
        groupId,
        requestId,
        status
      );

      setRequests((current) => removeGroupRecord(current, requestId));

      setMessage(
        result.message ||
        `Join request ${status} successfully.`
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to respond to join request."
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
                GROUP MANAGEMENT
              </span>

              <h1>Pending Join Requests</h1>

              <p>
                Review travelers who want to join
                your group.
              </p>
            </div>
          </div>

          {loading && <p className="notice" role="status">Loading join requestsâ€¦</p>}

          {error && (
            <div className="notice notice-error" role="alert">{error} <button className="button button-primary" type="button" onClick={() => handleLoadRequests(true)} disabled={loading} aria-busy={loading}>Try again</button></div>
          )}

          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}

          {loaded && requests.length === 0 && (
            <div className="empty-state">
              <Users size={24} />

              <h3>No pending requests</h3>

              <p>
                There are currently no requests
                waiting for approval.
              </p>
            </div>
          )}

          {requests.length > 0 && (
            <section>
              <h2>Requests ({requests.length})</h2>

              <div className="group-grid">
                {requests.map((request) => (
                  <article
                    className="group-card"
                    key={request._id}
                  >
                    <h3>Membership Request</h3>

                    <p>
                      <strong>Traveller:</strong>{" "}
                      {request.requestedBy?.name || `User ${String(request.requestedBy?._id || request.requestedBy)}`}
                    </p>

                    <p>
                      <strong>Status:</strong>{" "}
                      {request.status}
                    </p>

                    {request.createdAt && (
                      <p>
                        <strong>Requested:</strong>{" "}
                        {new Date(
                          request.createdAt
                        ).toLocaleString()}
                      </p>
                    )}

                    <div className="form-actions">
                      <button
                        type="button"
                        className="button button-primary"
                        disabled={processingId !== null || loading}
                        aria-busy={processingId === request._id}
                        onClick={() =>
                          handleRespond(
                            request._id,
                            "approved"
                          )
                        }
                      >
                        <Check size={16} />
                        {processingId === request._id
                          ? "Processing..."
                          : "Approve"}
                      </button>

                      <button
                        type="button"
                        className="button button-dark"
                        disabled={processingId !== null || loading}
                        aria-busy={processingId === request._id}
                        onClick={() =>
                          handleRespond(
                            request._id,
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
            </section>
          )}
        </section>
      </div>
</div>
  );
}

export default PendingJoinRequestsPage;
