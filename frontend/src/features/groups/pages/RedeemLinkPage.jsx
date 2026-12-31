import { Link, useLocation, useNavigate } from "react-router-dom";
import { redeemLink } from "../api/groups.api.js";
import { scopedGroupPage, useGroupAction } from "../useGroups.js";
import "../groups.css";

function RedeemLinkPage() {
  const token = useLocation().hash.slice(1);
  const navigate = useNavigate();
  const action = useGroupAction();
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
  return <div className="groups-app">
    <div className="groups-main">
      <section className="members-panel">
        <h1>Group invitation</h1>
        <p>Join only if you trust the person who shared this link. The group will see your membership.</p>
        {!valid && <p role="alert">This invitation link is incomplete.</p>}
        {action.error && <p role="alert">{action.error}</p>}
        <div className="form-actions">
          <button className="button button-primary" disabled={!valid || Boolean(action.pending)}
            onClick={() => action.submit("join", () => redeemLink(token),
              result => navigate("/groups/" + result.data.groupId, { replace: true }))}>
            {action.pending ? "Joining..." : "Join group"}
          </button>
          <Link to="/groups" replace>Cancel</Link>
        </div>
      </section>
    </div>
  </div>;
}

const RedeemLinkRoute = scopedGroupPage(RedeemLinkPage);
export default RedeemLinkRoute;
