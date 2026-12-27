function getMemberLabel(member) {
  if (typeof member.user === "string") return member.user;
  if (member.user?.name) return member.user.name;
  if (member.name) return member.name;
  return member.userId || member._id || "Group member";
}

function MemberList({ members = [] }) {
  if (members.length === 0) {
    return <p className="member-empty">No members to display yet.</p>;
  }

  return (
    <ul className="member-list">
      {members.map((member, index) => {
        const label = String(getMemberLabel(member));
        return (
          <li className="member-row" key={String(member._id ?? member.userId ?? index)}>
            <span className="member-avatar" aria-hidden="true">{label.slice(0, 1).toUpperCase()}</span>
            <span className="member-info">
              <strong>{label}</strong>
              <span>{member.role || "Traveller"}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default MemberList;
