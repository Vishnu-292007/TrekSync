import mongoose from "mongoose";
import { Session, Record, Point, Arrival } from "../models/location.models.js";
import { enqueue } from "../events/location.events.js";

// Propagate the session to every awaited operation including outbox writes.
mongoose.set("transactionAsyncLocalStorage", true);

export const repository = {
  transaction: work => mongoose.connection.transaction(work),
  enqueue,
  findSession: filter => Session.findOne(filter).lean(),
  sessions: filter => Session.find(filter).lean(),
  createSession: row => Session.create(row),
  changeSession: (filter, change) => Session.findOneAndUpdate(filter, { $set: change },
    { returnDocument: "after" }).lean(),
  previous: sessionId => Record.findOne({ sessionId }).lean(),
  saveFix: row => Record.updateOne({ sessionId: row.sessionId }, { $set: row },
    { upsert: true, runValidators: true }),
  eraseFix: sessionId => Record.deleteOne({ sessionId }),
  records: (scope, ids, now) => Record.find({
    ...scope, sessionId: { $in: ids }, expiresAt: { $gt: now }
  }).lean(),
  points: scope => Point.find(scope).sort({ order: 1, _id: 1 }).lean(),
  findPoint: filter => Point.findOne(filter).lean(),
  createPoint: row => Point.create(row).then(doc => doc.toObject()),
  changePoint: (filter, update) => Point.findOneAndUpdate(filter, update,
    { returnDocument: "after", runValidators: true }).lean(),
  removePoint: filter => Point.findOneAndDelete(filter).lean(),
  arrivals: filter => Arrival.find(filter).sort({ arrivedAt: -1 }).lean(),
  async recordArrival(row) {
    const { tripId, userId, pointId, revision } = row;
    const result = await Arrival.updateOne({ tripId, userId, pointId, revision },
      { $setOnInsert: row }, { upsert: true, timestamps: false });
    return result.upsertedId;
  },
  clearArrivals: filter => Arrival.deleteMany(filter),
  tripOwners: () => Point.aggregate([{ $group: { _id: "$tripId", userId: { $first: "$createdBy" } } }]),
  clearPoints: tripId => Point.deleteMany({ tripId })
};
