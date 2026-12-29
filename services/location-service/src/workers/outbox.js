import { randomUUID } from "node:crypto";
import { publishEvent } from "../../../../shared/messaging/index.js";
import { Outbox } from "../models/location.models.js";

export async function relay(publish = publishEvent, model = Outbox) {
  for (let count = 0; count < 20; count++) {
    const now = new Date();
    const lockToken = randomUUID();
    const row = await model.findOneAndUpdate({
      $or: [
        { status: "pending", nextAttemptAt: { $lte: now } },
        { status: "processing", lockedUntil: { $lte: now } }
      ]
    }, {
      $set: { status: "processing", lockToken, lockedUntil: new Date(Date.now() + 60000) },
      $inc: { attempts: 1 }
    }, { sort: { createdAt: 1 }, returnDocument: "after" });
    if (!row) return;
    const filter = { _id: row._id, lockToken };
    let result;
    try {
      await publish(row.eventType, "location-service", row.data, {
        eventId: row.eventId, occurredAt: row.occurredAt
      });
      result = { status: "published", publishedAt: new Date() };
    } catch {
      const failed = row.attempts >= 10;
      if (failed) console.error("Location event delivery exhausted", row.eventId);
      result = { status: failed ? "failed" : "pending",
        nextAttemptAt: new Date(Date.now() + Math.min(60000, 1000 * 2 ** row.attempts)) };
    }
    await model.updateOne(filter, { $set: { ...result, lockedUntil: null, lockToken: null } });
    if (result.status !== "published") return;
  }
}
