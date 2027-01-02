
import mongoose from "mongoose";
import Notification from "../models/notification.model.js";
import { createConsumer } from "../../../../shared/messaging/index.js";

const QUEUE = "notification.events";

export const handleEvent = async (event) => {
  if (
    !event ||
    typeof event.eventId !== "string" ||
    !event.eventId.trim() ||
    event.eventType !== "user.registered" ||
    event.source !== "user-service" ||
    event.version !== 1 ||
    !event.data
  ) {
    throw Object.assign(
      new Error("Invalid registration event"),
      { retryable: false }
    );
  }

  const { userId, name } = event.data;

  if (
    typeof userId !== "string" ||
    !mongoose.isObjectIdOrHexString(userId) ||
    typeof name !== "string" ||
    !name.trim()
  ) {
    throw Object.assign(
      new Error("Invalid registration event payload"),
      { retryable: false }
    );
  }

  const filter = {
    eventId: event.eventId,
    recipientId: userId,
    type: "welcome"
  };

  try {
    await Notification.updateOne(
      filter,
      {
        $setOnInsert: {
          ...filter,
          title: "Welcome to TrekSync!",
          message: `Hi ${name.trim()}, welcome to TrekSync. Start planning your next adventure!`,
          data: {},
          isRead: false,
          readAt: null
        }
      },
      {
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );
  } catch (error) {
    if (
      error.code !== 11000 ||
      !(await Notification.exists(filter))
    ) {
      throw error;
    }
  }

  console.log("Registration event processed:", event.eventId);
};

export const startNotificationConsumer = async () => {
  await Notification.init();

  return createConsumer({
    queue: QUEUE,
    routingKeys: ["user.registered"],
    handler: handleEvent
  });
};
