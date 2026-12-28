import api from "../../../lib/axios.js";

export async function getTripsByGroup(groupId) {
  const response = await api.get(
    `/api/v1/groups/${encodeURIComponent(groupId)}/trips`
  );

  return response.data;
}

export async function createTrip(groupId, tripData) {
  const response = await api.post(
    `/api/v1/groups/${encodeURIComponent(groupId)}/trips`,
    tripData
  );

  return response.data;
}

export async function getTripById(tripId) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}`
  );

  return response.data;
}

export async function updateTrip(tripId, tripData) {
  const response = await api.patch(
    `/api/v1/trips/${encodeURIComponent(tripId)}`,
    tripData
  );

  return response.data;
}

export async function deleteTrip(tripId) {
  const response = await api.delete(
    `/api/v1/trips/${encodeURIComponent(tripId)}`
  );

  return response.data;
}