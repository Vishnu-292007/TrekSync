import { randomUUID } from "node:crypto";
import { Outbox } from "../models/location.models.js";

// Only these identifiers and lifecycle fields leave Location Service.
const fields = {
  "location.shared": ["sessionId", "userId", "expiresAt"],
  "location.updated": ["sessionId", "reason"],
  "location.sharing.stopped": ["sessionId", "reason", "stoppedAt"],
  "location.destination.added": ["pointId", "createdBy"],
  "location.arrived": ["arrivalId", "pointId", "revision", "userId"]
};

export function eventData(type, scope, values) {
  const data = { tripId: scope.tripId, groupId: scope.groupId };
  for (const key of fields[type]) {
    const value = values[key];
    if (value == null) throw new Error("Missing event field " + key);
    data[key] = value instanceof Date ? value.toISOString() : key.endsWith("Id") ? String(value) : value;
  }
  return data;
}

export async function enqueue(type, scope, values) {
  await Outbox.create({
    eventId: randomUUID(), eventType: type, occurredAt: new Date(), data: eventData(type, scope, values)
  });
}
