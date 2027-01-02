import mongoose from "mongoose";
import Notification from "../models/notification.model.js";

function invalidEvent(message) {
  return Object.assign(new Error(message), {
    retryable: false
  });
}

function isValidId(value) {
  return (
    typeof value === "string" &&
    mongoose.isObjectIdOrHexString(value)
  );
}

function validateInvitation(event) {
  const { recipientId, actorId, groupId, invitationId } = event.data;

  if (
    event.source !== "group-service" ||
    !isValidId(recipientId) ||
    !isValidId(actorId) ||
    !isValidId(groupId) ||
    !isValidId(invitationId)
  ) {
    throw invalidEvent("Invalid group invitation event payload");
  }
}

async function upsertNotification(filter, notification) {
  try {
    await Notification.updateOne(
      filter,
      {
        $setOnInsert: {
          ...notification,
          ...filter,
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
}

async function handleInvitationCreated(event) {
  validateInvitation(event);

  const {
    recipientId,
    actorId,
    groupId,
    invitationId,
    groupName,
    status
  } = event.data;

  if (
    typeof groupName !== "string" ||
    !groupName.trim() ||
    groupName.length > 100 ||
    status !== "pending"
  ) {
    throw invalidEvent("Invalid invitation creation payload");
  }

  const safeGroupName = groupName
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ")
    .trim() || "Travel group";

  const filter = {
    recipientId,
    type: "group_invitation",
    "data.invitationId": invitationId.toLowerCase()
  };

  const update = {
    $setOnInsert: {
      eventId: event.eventId.trim(),
      recipientId,
      type: "group_invitation",
      title: "New group invitation",
      message: `You have been invited to join ${safeGroupName}.`,
      "data.status": "pending",
      isRead: false,
      readAt: null
    },
    $set: {
      "data.actorId": actorId,
      "data.groupId": groupId,
      "data.invitationId": invitationId.toLowerCase(),
      "data.groupName": safeGroupName
    }
  };

  try {
    await Notification.updateOne(filter, update, {
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: false
    });
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const result = await Notification.updateOne(
      filter,
      { $set: update.$set },
      { runValidators: true }
    );

    if (!result.matchedCount) {
      throw error;
    }
  }
}

async function handleInvitationResponded(event) {
  validateInvitation(event);

  const {
    recipientId,
    actorId,
    groupId,
    invitationId,
    status
  } = event.data;

  if (
    !["accepted", "rejected"].includes(status) ||
    actorId.toLowerCase() !== recipientId.toLowerCase()
  ) {
    throw invalidEvent("Invalid invitation response payload");
  }

  const filter = {
    recipientId,
    type: "group_invitation",
    "data.invitationId": invitationId.toLowerCase()
  };

  const update = {
    $setOnInsert: {
      eventId: event.eventId.trim(),
      recipientId,
      type: "group_invitation",
      "data.groupId": groupId,
      "data.invitationId": invitationId.toLowerCase()
    },
    $set: {
      title: status === "accepted"
        ? "Group invitation accepted"
        : "Group invitation declined",

      message: status === "accepted"
        ? "You accepted this group invitation."
        : "You declined this group invitation.",

      "data.status": status
    }
  };

  try {
    await Notification.updateOne(
      filter,
      {
        ...update,
        $setOnInsert: {
          ...update.$setOnInsert,
          isRead: true,
          readAt: new Date()
        }
      },
      {
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: false
      }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const result = await Notification.updateOne(
      filter,
      { $set: update.$set },
      { runValidators: true }
    );

    if (!result.matchedCount) {
      throw error;
    }
  }
}

export const handleNotificationEvent = async (event) => {
  if (
    !event ||
    typeof event.eventId !== "string" ||
    !event.eventId.trim() ||
    event.version !== 1 ||
    !event.data ||
    typeof event.data !== "object" ||
    Array.isArray(event.data)
  ) {
    throw invalidEvent("Invalid notification event");
  }

  switch (event.eventType) {
    case "user.registered": {
      const { userId, name } = event.data;

      if (
        event.source !== "user-service" ||
        !isValidId(userId) ||
        typeof name !== "string" ||
        !name.trim()
      ) {
        throw invalidEvent("Invalid registration event payload");
      }

      await upsertNotification(
        {
          eventId: event.eventId.trim(),
          recipientId: userId,
          type: "welcome"
        },
        {
          recipientId: userId,
          type: "welcome",
          title: "Welcome to TrekSync!",
          message: `Hi ${name.trim()}, welcome to TrekSync. Start planning your next adventure!`,
          data: {}
        }
      );

      break;
    }

    case "group.invitation.created":
      await handleInvitationCreated(event);
      break;

    case "group.invitation.responded":
      await handleInvitationResponded(event);
      break;

    default:
      throw invalidEvent("Unsupported notification event type");
  }

  console.log(
    "Notification event processed:",
    event.eventType,
    event.eventId
  );
};