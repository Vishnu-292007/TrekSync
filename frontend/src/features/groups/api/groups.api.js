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
