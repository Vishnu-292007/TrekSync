import { randomUUID } from "node:crypto";
import Outbox from "../models/outbox.model.js";
import { publishEvent } from "../../../../shared/messaging/index.js";

const POLL_INTERVAL = 2000;
const LOCK_DURATION = 60000;
const MAX_ATTEMPTS = 10;

let timer;
let running = false;
let stopped = true;
let activeTask;

const processOutbox = async () => {
  const now = new Date();
  const lockToken = randomUUID();

  await Outbox.updateMany(
    {
      attempts: { $gte: MAX_ATTEMPTS },
      $or: [
        { status: "pending" },
        {
          status: "processing",
          lockedUntil: { $lte: now }
        }
      ]
    },
    {
      $set: {
        status: "failed",
        lockedUntil: null,
        lockToken: null,
        lastError: "Maximum publishing attempts exhausted"
      }
    }
  );

  const event = await Outbox.findOneAndUpdate(
    {
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        {
          status: "pending",
          nextAttemptAt: { $lte: now }
        },
        {
          status: "processing",
          lockedUntil: { $lte: now }
        }
      ]
    },
    {
      $set: {
        status: "processing",
        lockToken,
        lockedUntil: new Date(Date.now() + LOCK_DURATION)
      },
      $inc: {
        attempts: 1
      }
    },
    {
      sort: { createdAt: 1 },
      returnDocument: "after"
    }
  );

  if (!event) return;

  const filter = {
    _id: event._id,
    status: "processing",
    lockToken
  };

  try {
    await publishEvent(
      event.eventType,
      event.source,
      event.data,
      {
        eventId: event.eventId,
        version: event.version,
        occurredAt: event.occurredAt
      }
    );
  } catch {
    const exhausted = event.attempts >= MAX_ATTEMPTS;

    const delay = Math.min(
      1000 * 2 ** event.attempts,
      60000
    );

    const result = await Outbox.updateOne(filter, {
      $set: {
        status: exhausted ? "failed" : "pending",
        nextAttemptAt: new Date(Date.now() + delay),
        lockedUntil: null,
        lockToken: null,
        lastError: "Event publishing failed"
      }
    });

    if (result.matchedCount !== 1) {
      console.warn("Outbox lock lost:", event.eventId);
      return;
    }

    console.error(
      exhausted
        ? "Outbox retries exhausted:"
        : "Outbox publishing failed:",
      event.eventId
    );

    return;
  }

  const result = await Outbox.updateOne(filter, {
    $set: {
      status: "published",
      publishedAt: new Date(),
      lockedUntil: null,
      lockToken: null,
      lastError: null
    }
  });

  if (result.matchedCount !== 1) {
    console.warn(
      "Outbox lock lost after publishing:",
      event.eventId
    );
    return;
  }

  console.log("Outbox event published:", event.eventId);
};

const tick = async () => {
  if (running || stopped) return;

  running = true;

  try {
    await processOutbox();
  } catch {
    console.error("Outbox worker error");
  } finally {
    running = false;
  }
};

export const startOutboxWorker = async () => {
  if (!stopped) return;

  await Outbox.init();

  stopped = false;

  timer = setInterval(() => {
    if (!running && !stopped) {
      activeTask = tick();
    }
  }, POLL_INTERVAL);

  console.log("Outbox worker started");
};

export const stopOutboxWorker = async () => {
  stopped = true;

  clearInterval(timer);
  timer = null;

  await activeTask;

  console.log("Outbox worker stopped");
};