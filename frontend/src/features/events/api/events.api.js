
import api from "../../../lib/axios.js";

export async function getEventsByTrip(tripId, accessToken) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}/events`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function createEvent(tripId, eventData, accessToken) {
  const response = await api.post(
    `/api/v1/trips/${encodeURIComponent(tripId)}/events`,
    eventData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function getEventById(eventId, accessToken) {
  const response = await api.get(
    `/api/v1/events/${encodeURIComponent(eventId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function updateEvent(eventId, eventData, accessToken) {
  const response = await api.patch(
    `/api/v1/events/${encodeURIComponent(eventId)}`,
    eventData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function deleteEvent(eventId, accessToken) {
  const response = await api.delete(
    `/api/v1/events/${encodeURIComponent(eventId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function submitEventRSVP(eventId, responseType, accessToken) {
  const response = await api.post(
    `/api/v1/events/${encodeURIComponent(eventId)}/rsvp`,
    { response: responseType },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}
