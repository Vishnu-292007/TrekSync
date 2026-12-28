
import api from "../../../lib/axios.js";

export async function getTripsByGroup(groupId, accessToken) {
  const response = await api.get(
    `/api/v1/groups/${encodeURIComponent(groupId)}/trips`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function createTrip(groupId, tripData, accessToken) {
  const response = await api.post(
    `/api/v1/groups/${encodeURIComponent(groupId)}/trips`,
    tripData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function getTripById(tripId, accessToken) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function updateTrip(tripId, tripData, accessToken) {
  const response = await api.patch(
    `/api/v1/trips/${encodeURIComponent(tripId)}`,
    tripData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function deleteTrip(tripId, accessToken) {
  const response = await api.delete(
    `/api/v1/trips/${encodeURIComponent(tripId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}
