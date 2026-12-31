import { useState } from "react";
import { createLink, revokeLink } from "../api/groups.api.js";
import { useGroupAction, useGroups } from "../useGroups.js";

export default function InviteLinks({ groupId, full }) {
  const links = useGroups("links", groupId);
  const action = useGroupAction();
  const [latest, setLatest] = useState(null);
  const [feedback, setFeedback] = useState("");
  function create() {
    setFeedback("");
    action.submit("create", async () => {
      const { data } = await createLink(groupId);
      setLatest({ id: data._id, url: window.location.origin + "/groups/redeem#" + data.token });
    });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(latest.url);
      setFeedback("Link copied.");
    } catch {
      setFeedback("Select the link and copy it manually.");
    }
  }
  return (
    <section className="members-panel">
      <h2>Invitation links</h2>
      <p>Anyone signed in with the link can join once. Links expire after 24 hours.</p>
      <button type="button" className="button button-primary" onClick={create} disabled={full || Boolean(action.pending)}>
        Create invitation link
      </button>
      {links.loading && <p role="status">Loading links...</p>}
      {links.error && <p role="alert">{links.error} <button onClick={links.reload}>Retry</button></p>}
      {action.error && <p role="alert">{action.error}</p>}
      {links.data?.map(link => (
        <div className="create-form" key={link._id}>
          <p>Expires {new Date(link.expiresAt).toLocaleString()}</p>
          {link._id === latest?.id && <>
            <label className="field-label">Copy now. This link will be hidden when you leave.
              <input value={latest.url} readOnly onFocus={event => event.target.select()} />
            </label>
            <button className="button button-dark" type="button" onClick={copy}>Copy link</button>
            <span role="status">{feedback}</span>
          </>}
          <button type="button" className="button button-danger" disabled={Boolean(action.pending)}
            onClick={() => {
              if (window.confirm("Revoke this invitation link?")) {
                action.submit(link._id, () => revokeLink(groupId, link._id), () => {
                  if (latest?.id === link._id) setLatest(null);
                });
              }
            }}>Revoke link</button>
        </div>
      ))}
    </section>
  );
}
