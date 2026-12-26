import { ArrowUpRight, LockKeyhole, Users } from "lucide-react";
import { Link } from "react-router-dom";

function GroupCard({ group }) {
  const groupId = group._id ?? group.id;
  const memberCount = Array.isArray(group.members) ? group.members.length : group.memberCount;
  const isPrivate = String(group.visibility).toLowerCase() === "private";

  return (
    <article className="group-card">
      <div className="card-topline">
        <span className={`visibility-pill ${isPrivate ? "is-private" : ""}`}>
          {isPrivate && <LockKeyhole size={12} />}{group.visibility || "Travel group"}
        </span>
        <span className="card-symbol"><Users size={18} /></span>
      </div>
      <h3>{group.name || "Untitled group"}</h3>
      <p className="group-description">{group.description || "A new travel story is waiting to be planned."}</p>
      <div className="card-bottom">
        <span className="member-count"><Users size={14} /> {memberCount ?? 0} {(memberCount ?? 0) === 1 ? "traveller" : "travellers"}</span>
        <Link className="card-link" to={`/groups/${groupId}`} aria-label={`View ${group.name}`}><ArrowUpRight size={17} /></Link>
      </div>
    </article>
  );
}

export default GroupCard;
