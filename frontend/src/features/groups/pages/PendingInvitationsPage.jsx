import { Link } from "react-router-dom";
import { Check, Mail, X } from "lucide-react";
import { respondToInvitation } from "../api/groups.api.js";
import { scopedGroupPage, useGroups, useGroupAction } from "../useGroups.js";
import "../groups.css";

function PendingInvitationsPage() {
  const { data: invitations = [], loading, loaded, error, reload } = useGroups("invitations");
  const action = useGroupAction();
  const accepted = action.result?.data?.status === "accepted";

  function respond(id, status) {
    if (status === "rejected" && !window.confirm("Decline this invitation?")) return;
    action.submit(id, async () => {
      const response = await respondToInvitation(id, status);
      if (response?.data?._id !== id || response.data.status !== status) {
        throw new Error("Could not confirm this response. Refresh your invitations.");
      }
      return response;
    });
  }

  return (
    <div className="groups-app">
      <div className="groups-main">
        <div className="detail-kicker"><Link to="/groups">Back to my groups</Link></div>
        <section className="group-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR INVITATIONS</span>
              <h1>Pending Invitations</h1>
              <p>Review invitations to join travel groups.</p>
            </div>
          </div>
          {loading && <p className="notice" role="status">Loading invitations…</p>}
          {(error || action.error) && (
            <div className="notice notice-error" role="alert">
              {error || action.error}{" "}
              <button className="button button-primary" type="button" onClick={() => { action.reset(); reload(); }} disabled={loading || Boolean(action.pending)}>Refresh invitations</button>
            </div>
          )}
          {action.result && (
            <p className="notice" role="status">
              {accepted ? "Invitation accepted." : "Invitation declined."}{" "}
              {accepted && <Link className="button button-primary" to={`/groups/${encodeURIComponent(action.result.data.groupId)}`}>Open group</Link>}
            </p>
          )}
          {loaded && !invitations.length && (
            <div className="empty-state">
              <Mail size={24} />
              <h3>No pending invitations</h3>
              <p>You have no group invitations waiting for a response.</p>
            </div>
          )}
          <div className="group-grid">
            {invitations.map(({ _id, groupId: group, createdAt, expiresAt }) => (
              <article className="group-card" key={_id} aria-busy={action.pending === _id}>
                <span className="visibility-pill">{group?.visibility || "Unavailable"}</span>
                <h3>{group?.name || "This group is no longer available"}</h3>
                {group?.description && <p>{group.description}</p>}
                {createdAt && <p>Received {new Date(createdAt).toLocaleString()}</p>}
                {expiresAt && <p>Expires {new Date(expiresAt).toLocaleString()}</p>}
                <div className="form-actions">
                  <button className="button button-primary" disabled={Boolean(action.pending) || !group?._id} onClick={() => respond(_id, "accepted")}>
                    <Check size={16} /> Accept
                  </button>
                  <button className="button button-dark" disabled={Boolean(action.pending)} onClick={() => respond(_id, "rejected")}>
                    <X size={16} /> Decline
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

const PendingInvitationsPageRoute = scopedGroupPage(PendingInvitationsPage);
export default PendingInvitationsPageRoute;
