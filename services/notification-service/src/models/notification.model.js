import mongoose from "mongoose";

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
      enum: [
        "welcome",
        "group_invitation",
        "join_request",
        "group_activity",
        "trip_update",
        "event_reminder",
        "expense_update",
        "settlement_update",
        "call_invitation"
      ]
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

const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

export default Notification;