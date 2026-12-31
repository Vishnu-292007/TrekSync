import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

export const invitationCreated = "group.invitation.created";

const id = { type: mongoose.Schema.Types.ObjectId, required: true };
const invitationData = new mongoose.Schema({
    recipientId: id,
    actorId: id,
    groupId: id,
    invitationId: id,
    groupName: { type: String, required: true, maxlength: 100 },
    status: { type: String, enum: ["pending"], required: true }
}, { _id: false, strict: "throw" });

// Keep the User Service relay fields, but isolate each service's leases and payloads.
const schema = new mongoose.Schema({
    eventId: { type: String, default: randomUUID, required: true, unique: true, immutable: true },
    eventType: { type: String, enum: [invitationCreated], default: invitationCreated, required: true, immutable: true },
    source: { type: String, default: "group-service", immutable: true },
    version: { type: Number, default: 1, immutable: true },
    occurredAt: { type: Date, required: true, immutable: true },
    data: { type: invitationData, required: true, immutable: true },
    status: { type: String, enum: ["pending", "processing", "published", "suppressed", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lockedUntil: Date,
    lockToken: String,
    publishedAt: Date,
    lastError: String
}, { timestamps: true, versionKey: false });

schema.index({ eventType: 1, "data.invitationId": 1 }, { unique: true });
schema.index({ status: 1, nextAttemptAt: 1 });
schema.index({ status: 1, lockedUntil: 1 });

const GroupOutbox = mongoose.model("GroupOutbox", schema);
export default GroupOutbox;

export async function enqueueInvitation(invitation, group, session) {
    if (!session?.inTransaction()) throw new Error("Invitation transaction required");
    // Display text only. Do not forward the request body, profile or group document.
    const groupName = group.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ").trim();
    return new GroupOutbox({
        eventType: invitationCreated,
        occurredAt: invitation.createdAt,
        data: {
            recipientId: invitation.invitedUser,
            actorId: invitation.invitedBy,
            groupId: invitation.groupId,
            invitationId: invitation._id,
            groupName: groupName || "Travel group",
            status: invitation.status
        }
    }).save({ session });
}
