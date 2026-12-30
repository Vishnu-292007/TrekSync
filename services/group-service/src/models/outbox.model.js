import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

export const invitationCreated = "group.invitation.created";
export const invitationResponded = "group.invitation.responded";

const id = {
    type: mongoose.Schema.Types.ObjectId,
    required: true
};

const invitationData = new mongoose.Schema({
    recipientId: id,
    actorId: id,
    groupId: id,
    invitationId: id,
    groupName: {
        type: String,
        required: function () {
            return this.status === "pending";
        },
        maxlength: 100
    },
    status: {
        type: String,
        enum: ["pending", "accepted", "rejected"],
        required: true
    }
}, {
    _id: false,
    strict: "throw",
    versionKey: false
});
const schema = new mongoose.Schema({
    eventId: {
        type: String,
        default: randomUUID,
        required: true,
        unique: true,
        immutable: true
    },
    eventType: {
        type: String,
        enum: [invitationCreated, invitationResponded],
        default: invitationCreated,
        required: true,
        immutable: true
    },
    source: {
        type: String,
        default: "group-service",
        immutable: true
    },
    version: {
        type: Number,
        default: 1,
        immutable: true
    },
    occurredAt: {
        type: Date,
        required: true,
        immutable: true
    },
    data: {
        type: invitationData,
        required: true,
        immutable: true
    },
    status: {
        type: String,
        enum: ["pending", "processing", "published", "failed"],
        default: "pending"
    },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lockedUntil: Date,
    lockToken: String,
    publishedAt: Date,
    lastError: String
}, { timestamps: true, versionKey: false });

schema.pre("validate", function () {
    if (!this.data) return;

    if (
        this.eventType === invitationCreated &&
        this.data.status !== "pending"
    ) {
        this.invalidate("data.status", "Created invitation must be pending");
    }

    if (
        this.eventType === invitationResponded &&
        !["accepted", "rejected"].includes(this.data.status)
    ) {
        this.invalidate("data.status", "Invalid invitation response status");
    }
});

schema.index(
    { eventType: 1, "data.invitationId": 1 },
    { unique: true }
);

schema.index({ status: 1, nextAttemptAt: 1 });
schema.index({ status: 1, lockedUntil: 1 });

const GroupOutbox = mongoose.model("GroupOutbox", schema);

export default GroupOutbox;

export async function enqueueInvitation(invitation, group, session) {
    if (!session?.inTransaction()) {
        throw new Error("Invitation transaction required");
    }

    const groupName = group.name
        .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ")
        .trim();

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

export async function enqueueInvitationResponse(invitation, session) {
    if (!session?.inTransaction()) {
        throw new Error("Invitation response transaction required");
    }

    return new GroupOutbox({
        eventType: invitationResponded,
        occurredAt: invitation.updatedAt || new Date(),
        data: {
            recipientId: invitation.invitedUser,
            actorId: invitation.invitedUser,
            groupId: invitation.groupId,
            invitationId: invitation._id,
            status: invitation.status
        }
    }).save({ session });
}