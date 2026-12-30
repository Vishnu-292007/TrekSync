import api from "../../../lib/axios.js";

export async function createGroup(groupData) {
  const response = await api.post("/api/groups", groupData);
  return response.data;
}

export async function getMyGroups(signal) {
  const response = await api.get("/api/groups/my-groups", { signal });
  return response.data;
}

export async function getGroupById(groupId, signal) {
  const response = await api.get(`/api/groups/${encodeURIComponent(groupId)}`, { signal });
  return response.data;
}

export async function getPublicGroups(signal) {
  const response = await api.get("/api/groups/public", { signal });
  return response.data;
}

export async function sendJoinRequest(groupId) {
  const response = await api.post(`/api/groups/${encodeURIComponent(groupId)}/join-requests`, {});
  return response.data;
}

export async function getPendingJoinRequests(groupId, signal) {
  const response = await api.get(`/api/groups/${encodeURIComponent(groupId)}/join-requests/pending`, { signal });
  return response.data;
}

export async function respondToJoinRequest(groupId, requestId, status) {
  const response = await api.patch(`/api/groups/${encodeURIComponent(groupId)}/join-requests/${encodeURIComponent(requestId)}/respond`, { status });
  return response.data;
}

export async function inviteUser(groupId, email) {
  const response = await api.post(`/api/groups/${encodeURIComponent(groupId)}/invitations`, { email });
  return response.data;
}

export async function getPendingInvitations(signal) {
  const response = await api.get("/api/groups/invitations/pending", { signal });
  return response.data;
}

export async function respondToInvitation(invitationId, status) {
  const response = await api.patch(`/api/groups/invitations/${encodeURIComponent(invitationId)}/respond`, { status });
  return response.data;
}

export async function updateGroup(groupId, groupData) {
  const response = await api.patch(`/api/groups/${encodeURIComponent(groupId)}`, groupData);
  return response.data;
}

export async function deleteGroup(groupId) {
  const response = await api.delete(`/api/groups/${encodeURIComponent(groupId)}`);
  return response.data;
}

export async function leaveGroup(groupId) {
  const response = await api.delete(`/api/groups/${encodeURIComponent(groupId)}/leave`);
  return response.data;
}

export async function removeGroupMember(groupId, memberId) {
  const response = await api.delete(`/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`);
  return response.data;
}

export async function updateGroupMemberRole(groupId, memberId, role) {
  const response = await api.patch(`/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}/role`, { role });
  return response.data;
}

export async function transferGroupOwnership(groupId, newOwnerId) {
  const response = await api.patch(`/api/groups/${encodeURIComponent(groupId)}/ownership`, { newOwnerId });
  return response.data;
}
