import { randomUUID } from "node:crypto";
import { publishEvent } from "../../../../shared/messaging/index.js";
import GroupOutbox from "../models/outbox.model.js";
import Invitation from "../models/invitationmodel.js";

const MAX_ATTEMPTS = 10;
const LOCK_MS = 60_000;
const POLL_MS = 2_000;

// Recheck on every attempt, including recovery of an expired lease.
// A later response can still race broker delivery, so consumers must reconcile too.
async function pendingInvitation(data) {
    const row = await Invitation.findOne({
        _id: data.invitationId,
        groupId: data.groupId,
        invitedUser: data.recipientId,
        invitedBy: data.actorId,
        status: "pending"
    }).select("_id expiresAt").lean();
    return Boolean(row && (row.expiresAt == null || row.expiresAt > new Date()));
}

export async function processOutbox({
    model = GroupOutbox, publish = publishEvent, isPending = pendingInvitation
} = {}) {
    const now = new Date();
    const lockToken = randomUUID();
    const expired = { status: "processing", lockedUntil: { $lte: now } };

    // A process can exit after claiming the last attempt.
    await model.updateMany(
        { ...expired, attempts: { $gte: MAX_ATTEMPTS } },
        { $set: { status: "failed", lockedUntil: null, lockToken: null, lastError: "Final lease expired" } }
    );

    const event = await model.findOneAndUpdate({
        attempts: { $lt: MAX_ATTEMPTS },
        $or: [
            { status: "pending", nextAttemptAt: { $lte: now } },
            expired
        ]
    }, {
        $set: { status: "processing", lockToken, lockedUntil: new Date(now.getTime() + LOCK_MS) },
        $inc: { attempts: 1 }
    }, { sort: { createdAt: 1 }, returnDocument: "after" });
    if (!event) return false;

    const filter = { _id: event._id, status: "processing", lockToken };
    let result;
    try {
        if (!await isPending(event.data)) {
            result = { status: "suppressed", lastError: null };
        } else {
            // Resolves only after broker confirmation and no mandatory return.
            await publish(event.eventType, event.source, event.data, {
                eventId: event.eventId, version: event.version, occurredAt: event.occurredAt
            });
            result = { status: "published", publishedAt: new Date(), lastError: null };
        }
    } catch {
        const exhausted = event.attempts >= MAX_ATTEMPTS;
        const delay = Math.min(1000 * 2 ** event.attempts, 60_000);
        result = {
            status: exhausted ? "failed" : "pending",
            nextAttemptAt: new Date(Date.now() + delay),
            lastError: "Event publishing failed"
        };
        console.warn(exhausted ? "Group outbox retries exhausted" : "Group outbox publish failed");
    }

    // If persisting a confirm fails, lease recovery may redeliver the same event ID.
    const write = await model.updateOne(filter, {
        $set: { ...result, lockedUntil: null, lockToken: null }
    });
    if (write.matchedCount !== 1) console.warn("Group outbox lease lost");
    return true;
}

export function startOutboxWorker(processOne = processOutbox, pollMs = POLL_MS) {
    let stopped = false;
    let timer;
    let active;

    async function tick() {
        let processed = false;
        try {
            processed = await processOne();
        } catch {
            console.error("Group outbox worker error");
        }
        if (!stopped) {
            timer = setTimeout(() => { active = tick(); }, processed ? 0 : pollMs);
        }
    }

    active = tick();
    return async function stop() {
        stopped = true;
        clearTimeout(timer);
        await active;
    };
}
