import api from "../../../lib/axios.js";

export async function getEventsByTrip(tripId) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}/events`
  );

  return response.data;
}

export async function createEvent(tripId, eventData) {
  const response = await api.post(
    `/api/v1/trips/${encodeURIComponent(tripId)}/events`,
    eventData
  );

  return response.data;
}

export async function getEventById(eventId) {
  const response = await api.get(
    `/api/v1/events/${encodeURIComponent(eventId)}`
  );

  return response.data;
}

export async function updateEvent(eventId, eventData) {
  const response = await api.patch(
    `/api/v1/events/${encodeURIComponent(eventId)}`,
    eventData
  );

  return response.data;
}

export async function deleteEvent(eventId) {
  const response = await api.delete(
    `/api/v1/events/${encodeURIComponent(eventId)}`
  );

  return response.data;
}

export async function submitEventRSVP(eventId, responseType) {
  const response = await api.post(
    `/api/v1/events/${encodeURIComponent(eventId)}/rsvp`,
    { response: responseType }
  );

  return response.data;
}