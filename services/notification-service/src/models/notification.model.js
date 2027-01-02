
import mongoose from "mongoose";

export const notificationTypes = [
  "welcome",
  "group_invitation",
  "join_request",
  "group_activity",
  "trip_update",
  "event_reminder",
  "expense_update",
  "settlement_update",
  "call_invitation"
];

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },

    eventId: {
      type: String,
      trim: true,
      immutable: true
    },

    type: {
      type: String,
      required: true,
      enum: notificationTypes
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    message: {
      type: String,
      required: true,
      trim: true
    },

    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },

    isRead: {
      type: Boolean,
      default: false
    },

    readAt: {
      type: Date,
      default: null
    },

    isDeleted: {
      type: Boolean,
      default: false
    },

    deletedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

notificationSchema.index({
  recipientId: 1,
  isRead: 1,
  isDeleted: 1,
  createdAt: -1
});

notificationSchema.index(
  {
    eventId: 1,
    recipientId: 1,
    type: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      eventId: { $type: "string" }
    }
  }
);

notificationSchema.index(
  {
    recipientId: 1,
    type: 1,
    "data.invitationId": 1
  },
  {
    unique: true,
    partialFilterExpression: {
      type: "group_invitation",
      "data.invitationId": { $type: "string" }
    }
  }
);

const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

export default Notification;
