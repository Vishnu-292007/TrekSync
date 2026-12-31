import fs from "node:fs";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import loader from "@grpc/proto-loader";
import Notification from "../models/notification.model.js";

let client;
export function closeInvitationClient() {
  client?.close();
  client = undefined;
}

export async function lookupStates(recipient, ids) {
  if (!client) {
    const env = process.env;
    const proto = fileURLToPath(new URL("../../../../shared/proto/group.proto", import.meta.url));
    const { GroupService } = grpc.loadPackageDefinition(loader.loadSync(proto, { keepCase: true, defaults: true })).group;
    client = new GroupService(env.GROUP_GRPC_ADDRESS, grpc.credentials.createSsl(
      fs.readFileSync(env.GRPC_CA_PATH), fs.readFileSync(env.GRPC_CLIENT_KEY_PATH),
      fs.readFileSync(env.GRPC_CLIENT_CERT_PATH)
    ));
  }
  return new Promise((resolve, reject) => client.CheckInvitationEvents(
    { recipient_id: String(recipient), event_ids: ids }, { deadline: Date.now() + 3000 },
    (error, result) => error ? reject(error) : resolve(result.states)
  ));
}

function invalid() {
  throw Object.assign(new Error("Invalid group invitation event"), { retryable: false });
}

const id = value => typeof value === "string" && /^[a-f0-9]{24}$/.test(value);
const terminal = ["accepted", "rejected", "cancelled", "expired", "deleted"];
const pending = { type: "group_invitation", "data.status": "pending" };

async function settle(recipientId, eventIds, status) {
  const filter = { ...pending, recipientId, eventId: { $in: eventIds } };
  await Notification.updateMany(filter, [{ $set: {
    "data.status": status, isRead: true,
    readAt: { $ifNull: ["$readAt", "$$NOW"] },
    message: "This group invitation is no longer pending."
  } }], { updatePipeline: true });
}

export async function consumeInvitation(event, lookup = lookupStates) {
  const { eventId, source, version, occurredAt, data } = event;
  if (source !== "group-service" || version !== 1 ||
      typeof eventId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(eventId) ||
      typeof occurredAt !== "string" || !Number.isFinite(Date.parse(occurredAt)) ||
      new Date(occurredAt).toISOString() !== occurredAt || data?.status !== "pending") invalid();
  const { recipientId, actorId, invitationId, groupId, groupName } = data;
  if (![recipientId, actorId, invitationId, groupId].every(id) || recipientId === actorId ||
      typeof groupName !== "string" || !groupName.trim() || groupName.trim() !== groupName ||
      groupName.length > 100 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(groupName)) invalid();

  const [state] = await lookup(recipientId, [eventId]);
  if (state?.event_id !== eventId || state.actor_id !== actorId ||
      state.group_id !== groupId || state.invitation_id !== invitationId ||
      state.group_name !== groupName) invalid();
  if (terminal.includes(state.status)) return settle(recipientId, [eventId], state.status);
  if (state.status !== "pending") invalid();

  const filter = { eventId, recipientId, type: "group_invitation" };
  try {
    await Notification.updateOne(filter, { $setOnInsert: {
      ...filter, title: "Group invitation", message: "You were invited to join " + groupName + ".",
      data: { invitationId, groupId, status: "pending" }, isRead: false, readAt: null
    } }, { upsert: true, runValidators: true });
  } catch (error) {
    if (error.code !== 11000 || !await Notification.exists(filter)) throw error;
  }
}

// Resolve once per batch before pagination or counting, including previously read invitations.
export async function reconcileInvitations(recipientId, lookup = lookupStates) {
  const ids = await Notification.distinct("eventId", { ...pending, recipientId, eventId: { $type: "string" } });
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    let states;
    try {
      states = await lookup(recipientId, batch);
    } catch {
      throw Object.assign(new Error("Invitation check unavailable"), { statusCode: 503 });
    }
    for (const status of terminal) {
      const resolved = states.filter(s => s.status === status && batch.includes(s.event_id)).map(s => s.event_id);
      if (resolved.length) await settle(recipientId, resolved, status);
    }
  }
}
