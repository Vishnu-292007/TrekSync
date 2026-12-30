import { Link } from "react-router-dom";
import { Check, Users, X } from "lucide-react";
import { respondToJoinRequest } from "../api/groups.api.js";
import { scopedGroupPage, useGroups, useGroupAction, useGroupDetails } from "../useGroups.js";
import "../groups.css";

function PendingJoinRequestsPage({ groupId }) {
  const details = useGroupDetails(groupId);
  const group = details.data;
  const allowed = details.permissions.isAdmin;
  const full = group && group.members.length >= group.maxMembers;
  const query = useGroups("requests", groupId, allowed);
  const action = useGroupAction();
  const error = details.error || query.error || action.error;
  const loading = details.loading || query.loading;
  const requests = allowed && query.loaded ? query.data : [];

  function respond(id, status) {
    if (status === "rejected" && !window.confirm("Reject this join request?")) return;
    action.submit(id, () => respondToJoinRequest(groupId, id, status));
  }

  function refresh() {
    action.reset();
    if (allowed) query.reload();
    details.reload();
  }

  return (
    <div className="groups-app">
      <div className="groups-main">
        <div className="detail-kicker">
          <Link to={`/groups/${encodeURIComponent(groupId)}`}>Group details</Link>
          {group?.name}
        </div>
        <section className="group-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">GROUP MANAGEMENT</span>
              <h1>Pending Join Requests</h1>
              {allowed && <p>Review travellers who want to join your group.</p>}
            </div>
          </div>
          {group && !allowed && <p role="alert">Only owners and admins can review join requests.</p>}
          {allowed && group.visibility === "private" && <p role="status">Private groups cannot approve join requests.</p>}
          {allowed && full && <p className="notice" role="status">This group is full. Increase capacity to approve requests.</p>}
          {loading && <p className="notice" role="status">Loading join requests…</p>}
          {error && (
            <div className="notice notice-error" role="alert">
              {error}{" "}
              <button type="button" className="button button-primary" onClick={refresh} disabled={loading || Boolean(action.pending)}>Refresh requests</button>
            </div>
          )}
          {action.result && <p className="notice" role="status">{action.result.message}</p>}
          {allowed && query.loaded && !requests.length && (
            <div className="empty-state">
              <Users size={25} />
              <h3>No pending requests</h3>
              <p>There are currently no requests waiting for approval.</p>
            </div>
          )}
          <div className="group-grid">
            {requests.map(({ _id, requestedBy, createdAt }) => (
              <article className="group-card" key={_id} aria-busy={action.pending === _id}>
                <h3>{requestedBy.name || "Unknown traveller"}</h3>
                {createdAt && <p>Requested {new Date(createdAt).toLocaleString()}</p>}
                <div className="form-actions">
                  <button className="button button-primary" disabled={Boolean(action.pending) || full || group.visibility !== "public"} onClick={() => respond(_id, "approved")}>
                    <Check size={16} /> Approve
                  </button>
                  <button className="button button-dark" disabled={Boolean(action.pending)} onClick={() => respond(_id, "rejected")}>
                    <X size={16} /> Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

const PendingJoinRequestsPageRoute = scopedGroupPage(PendingJoinRequestsPage);
export default PendingJoinRequestsPageRoute;
