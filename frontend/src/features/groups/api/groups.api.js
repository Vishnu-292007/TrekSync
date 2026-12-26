import api from "../../../lib/axios.js";

export async function createGroup(groupData, accessToken) {
  const response = await api.post("/api/groups", groupData, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return response.data;
}

export async function getMyGroups(accessToken) {
  const response = await api.get("/api/groups/my-groups", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return response.data;
}

export async function getGroupById(groupId, accessToken) {
  const response = await api.get(`/api/groups/${encodeURIComponent(groupId)}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return response.data;
}

export async function getPublicGroups(accessToken) {
  const response = await api.get("/api/groups/public", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return response.data;
}


export async function sendJoinRequest(groupId, accessToken) {
  const response = await api.post(
    `/api/groups/${encodeURIComponent(groupId)}/join-requests`,
    {},
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}


export async function getPendingJoinRequests(
  groupId,
  accessToken
) {
  const response = await api.get(
    `/api/groups/${encodeURIComponent(groupId)}/join-requests/pending`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function respondToJoinRequest(
  groupId,
  requestId,
  status,
  accessToken
) {
  const response = await api.patch(
    `/api/groups/${encodeURIComponent(groupId)}/join-requests/${encodeURIComponent(requestId)}/respond`,
    { status },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}


export async function inviteUser(
  groupId,
  invitedUser,
  accessToken
) {
  const response = await api.post(
    `/api/groups/${encodeURIComponent(groupId)}/invitations`,
    { invitedUser },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function getPendingInvitations(accessToken) {
  const response = await api.get(
    "/api/groups/invitations/pending",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function respondToInvitation(
  invitationId,
  status,
  accessToken
) {
  const response = await api.patch(
    `/api/groups/invitations/${encodeURIComponent(invitationId)}/respond`,
    { status },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}


export async function updateGroup(groupId, groupData, accessToken) {
  const response = await api.patch(
    `/api/groups/${encodeURIComponent(groupId)}`,
    groupData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function deleteGroup(groupId, accessToken) {
  const response = await api.delete(
    `/api/groups/${encodeURIComponent(groupId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function leaveGroup(groupId, accessToken) {
  const response = await api.delete(
    `/api/groups/${encodeURIComponent(groupId)}/leave`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}



export async function removeGroupMember(
  groupId,
  memberId,
  accessToken
) {
  const response = await api.delete(
    `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function updateGroupMemberRole(
  groupId,
  memberId,
  role,
  accessToken
) {
  const response = await api.patch(
    `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}/role`,
    { role },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function transferGroupOwnership(
  groupId,
  newOwnerId,
  accessToken
) {
  const response = await api.patch(
    `/api/groups/${encodeURIComponent(groupId)}/ownership`,
    { newOwnerId },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}


