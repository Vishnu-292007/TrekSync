import { getGroupPermissions } from "../group.utils.js";
import { ArrowUpRight, LockKeyhole, Users } from "lucide-react";
import { Link } from "react-router-dom";

function GroupCard({ group, userId }) {
  const { role } = getGroupPermissions(group, userId);
  const groupId = group._id ?? group.id;
  const memberCount = Array.isArray(group.members) ? group.members.length : group.memberCount;
  const isPrivate = String(group.visibility).toLowerCase() === "private";

  return (
    <article className="group-card">
      <div className="card-topline">
        <span className={`visibility-pill ${isPrivate ? "is-private" : ""}`}>
          {isPrivate && <LockKeyhole size={12} />}{group.visibility || "Travel group"}
        </span>
        {role && <span className="role-badge">{role}</span>}
      </div>
      <h3>{group.name || "Untitled group"}</h3>
      <p className="group-description">{group.description || "A new travel story is waiting to be planned."}</p>
      <div className="card-bottom">
        <span className="member-count"><Users size={14} /> {memberCount} / {group.maxMembers} members</span>
        <Link className="card-link" to={`/groups/${groupId}`} aria-label={`View ${group.name}`}><ArrowUpRight size={17} /></Link>
      </div>
    </article>
  );
}

export default GroupCard;
