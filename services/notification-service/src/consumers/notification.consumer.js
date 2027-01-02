
import { createConsumer } from "../../../../shared/messaging/index.js";
import Notification from "../models/notification.model.js";
import { handleNotificationEvent } from "./notification.processor.js";

const QUEUE = "notification.events";

export { handleNotificationEvent as handleEvent };

export const startNotificationConsumer = async () => {
  await Notification.init();

  return createConsumer({
    queue: QUEUE,
    routingKeys: [
      "user.registered",
      "group.invitation.created",
      "group.invitation.responded"
    ],
    handler: handleNotificationEvent
  });
};
