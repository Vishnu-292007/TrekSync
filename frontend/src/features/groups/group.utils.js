export function getGroupsFromResponse(result) {
  let payload = result;
  for (let depth = 0; depth < 4; depth += 1) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.groups)) return payload.groups;
    if (!payload || typeof payload !== "object" || !("data" in payload)) break;
    payload = payload.data;
  }
  return null;
}

export function getGroupFromResponse(result) {
  const payload = result?.data?.data ?? result?.data ?? result;
  const group = payload?.group ?? payload;
  if (!group || typeof group !== "object" || Array.isArray(group)) {
    throw new Error("The Group Service returned an unexpected response.");
  }
  return group;
}

export function validateGroupInput(formData, { editing = false } = {}) {
  const name = String(formData.name ?? "").trim();
  const description = String(formData.description ?? "").trim();
  const maxMembers = Number(formData.maxMembers);
  const nameLimit = editing ? 100 : 70;
  const descriptionLimit = editing ? 1000 : 500;
  const minimumMembers = 2;
  const maximumMembers = 100;

  if (!name || name.length > nameLimit) {
    return { error: `Enter a group name between 1 and ${nameLimit} characters.` };
  }
  if ((!editing && !description) || description.length > descriptionLimit) {
    return { error: editing
      ? `Description cannot exceed ${descriptionLimit} characters.`
      : `Enter a description between 1 and ${descriptionLimit} characters.` };
  }
  if (!Number.isInteger(maxMembers) || maxMembers < minimumMembers || maxMembers > maximumMembers) {
    return { error: `Choose a whole number between ${minimumMembers} and ${maximumMembers} travellers.` };
  }
  return { value: { ...formData, name, description, maxMembers } };
}

export function getGroupPermissions(group, userId) {
  const currentId = userId == null ? "" : String(userId);
  const member = (Array.isArray(group?.members) ? group.members : [])
    .find((entry) => String(entry.userId?._id ?? entry.userId ?? entry.user?._id ?? "") === currentId);
  const role = member?.role ?? null;
  return {
    role,
    isMember: Boolean(member),
    isAdmin: role === "owner" || role === "admin",
    isOwner: role === "owner",
  };
}

export function getMemberActions(viewerRole, targetRole, targetId, viewerId) {
  const isOwner = viewerRole === "owner";
  const isAdmin = isOwner || viewerRole === "admin";
  const targetIsOwner = targetRole === "owner";
  const targetIsSelf = String(targetId) === String(viewerId);
  return {
    canChangeRole: isOwner && !targetIsOwner,
    canTransferOwnership: isOwner && !targetIsOwner,
    canRemove: isAdmin && !targetIsOwner && !targetIsSelf &&
      (isOwner || targetRole === "member"),
  };
}

export function getCreatedGroupDestination(result) {
  let group;
  try {
    group = getGroupFromResponse(result);
  } catch {
    return "/groups";
  }
  const id = group?._id ?? group?.id ?? group?.group?._id ?? group?.group?.id;
  return id ? `/groups/${encodeURIComponent(String(id))}` : "/groups";
}

export function removeGroupRecord(records, id) {
  return records.filter((record) => String(record._id ?? record.id) !== String(id));
}

export function filterPublicGroups(groups, search) {
  const query = String(search ?? "").trim().toLowerCase();
  if (!query) return groups;
  return groups.filter((group) =>
    `${group.name ?? ""}\n${group.description ?? ""}`.toLowerCase().includes(query));
}
