import Trip from "../models/trip.model.js";
import { validateGroupMembership } from "../grpc/groupClient.js";

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

function id(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{24}$/i.test(value)) fail(400, "Invalid ID");
  return value.toLowerCase();
}

export async function requireMember(groupId, userId) {
  id(groupId);
  const result = await validateGroupMembership(groupId, userId).catch(() => fail(503, "Membership unavailable"));
  if (!result.group_exists || !result.is_member) fail(403, "Current group membership required");
}

export async function requireTripOwner(tripId, userId) {
  const trip = await Trip.findById(id(tripId)).select("createdBy groupId status +participantIds").lean();
  if (!trip || trip.createdBy.toLowerCase() !== userId) fail(403, "Trip creator access required");
  await requireMember(trip.groupId, userId);
  return trip;
}

export async function listParticipants(req, res) {
  const trip = await requireTripOwner(req.params.tripId, req.userId);
  res.json({ success: true, data: { creatorId: req.userId, participantIds: trip.participantIds ?? [] } });
}

export async function addParticipant(req, res) {
  const userId = id(req.body?.userId);
  const trip = await requireTripOwner(req.params.tripId, req.userId);
  if (userId === req.userId) fail(409, "The trip creator already participates");
  await requireMember(trip.groupId, userId);
  const result = await Trip.updateOne({ _id: trip._id, createdBy: trip.createdBy },
    { $addToSet: { participantIds: userId } });
  if (!result.matchedCount) fail(404, "Trip not found");
  res.status(201).json({ success: true, data: { userId } });
}

export async function removeParticipant(req, res) {
  const userId = id(req.params.userId);
  const trip = await requireTripOwner(req.params.tripId, req.userId);
  if (userId === req.userId) fail(409, "The creator must remain on the trip");
  await Trip.updateOne({ _id: trip._id, createdBy: trip.createdBy }, { $pull: { participantIds: userId } });
  res.sendStatus(204);
}
