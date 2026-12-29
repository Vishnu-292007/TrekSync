import mongoose from "mongoose";

const { Schema, model } = mongoose;
const foreignId = { type: String, required: true, match: /^[a-f0-9]{24}$/ };
const localId = { type: Schema.Types.ObjectId, required: true };
const scope = { tripId: foreignId, groupId: foreignId };
const owned = { ...scope, userId: foreignId };
const date = { type: Date, required: true };
const point = new Schema({
  type: { type: String, enum: ["Point"], required: true },
  coordinates: {
    type: [Number], required: true,
    validate: p => p.length === 2 && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90
  }
}, { _id: false });
const geometry = { type: point, required: true };
const options = { timestamps: true, versionKey: false };

const sessionSchema = new Schema({
  ...owned, startedAt: date, expiresAt: date,
  status: { type: String, enum: ["active", "stopped"], default: "active" },
  lastSeq: { type: Number, required: true }, stoppedAt: Date, stopReason: String
}, options);
sessionSchema.index({ tripId: 1, userId: 1 }, { unique: true, partialFilterExpression: { status: "active" } });
sessionSchema.index({ status: 1, expiresAt: 1 });
sessionSchema.index({ stoppedAt: 1 }, { expireAfterSeconds: 86400 });

const recordSchema = new Schema({
  ...owned, sessionId: localId, point: geometry,
  accuracyM: { type: Number, required: true, min: 0 }, seq: Number,
  observedAt: date, receivedAt: date, expiresAt: date
}, options);
recordSchema.index({ sessionId: 1 }, { unique: true });
recordSchema.index({ tripId: 1, groupId: 1, expiresAt: 1 });
recordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const pointSchema = new Schema({
  ...scope, createdBy: foreignId, name: { type: String, required: true, maxlength: 100 },
  kind: { type: String, enum: ["destination", "meeting_point", "stop"], required: true },
  point: geometry, radiusM: { type: Number, required: true }, order: { type: Number, default: 0 },
  revision: { type: Number, default: 1 }, revisedAt: date
}, options);
pointSchema.index({ tripId: 1, groupId: 1, order: 1 });

const arrivalSchema = new Schema({
  ...owned, pointId: localId, revision: { type: Number, required: true }, arrivedAt: date
}, options);
arrivalSchema.index({ tripId: 1, userId: 1, pointId: 1, revision: 1 }, { unique: true });

const outboxSchema = new Schema({
  eventId: { type: String, required: true, unique: true, immutable: true },
  eventType: { type: String, required: true }, occurredAt: date,
  data: { type: Schema.Types.Mixed, required: true },
  status: { type: String, enum: ["pending", "processing", "published", "failed"], default: "pending" },
  attempts: { type: Number, default: 0 }, nextAttemptAt: { type: Date, default: Date.now },
  lockToken: String, lockedUntil: Date, publishedAt: Date
}, options);
outboxSchema.index({ status: 1, nextAttemptAt: 1 });
outboxSchema.index({ status: 1, lockedUntil: 1 });
outboxSchema.index({ publishedAt: 1 }, { expireAfterSeconds: 86400 });

export const Session = model("LocationSession", sessionSchema, "location_sessions");
export const Record = model("LocationRecord", recordSchema, "location_records");
export const Point = model("LocationPoint", pointSchema, "location_points");
export const Arrival = model("LocationArrival", arrivalSchema, "location_arrivals");
export const Outbox = model("LocationOutbox", outboxSchema, "outbox");
