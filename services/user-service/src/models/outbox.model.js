import mongoose from "mongoose";

const outboxSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      immutable: true
    },

    eventType: {
      type: String,
      required: true
    },

    source: {
      type: String,
      required: true
    },

    version: {
      type: Number,
      default: 1
    },

    occurredAt: {
      type: Date,
      required: true
    },

    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },

    status: {
      type: String,
      enum: ["pending", "processing", "published", "failed"],
      default: "pending"
    },

    attempts: {
      type: Number,
      default: 0
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now
    },

    lockedUntil: {
      type: Date,
      default: null
    },

    lockToken: {
      type: String,
      default: null
    },

    publishedAt: {
      type: Date,
      default: null
    },

    lastError: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

outboxSchema.index({
  status: 1,
  nextAttemptAt: 1
});

outboxSchema.index({
  status: 1,
  lockedUntil: 1
});

const Outbox = mongoose.model("Outbox", outboxSchema);

export default Outbox;