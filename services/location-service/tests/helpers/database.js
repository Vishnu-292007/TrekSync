import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import * as models from "../../src/models/location.models.js";

// Exercise Mongoose's own casting and validation. Only the collection operations
// used by the service are replaced when no test replica set is supplied.
function match(row, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value?.$gt !== undefined) return row[key] > value.$gt;
    if (value?.$lt !== undefined) return row[key] < value.$lt;
    if (value?.$lte !== undefined) return row[key] <= value.$lte;
    if (value?.$in) return value.$in.some(v => String(v) === String(row[key]));
    return String(row[key]) === String(value);
  });
}

export async function testDatabase(t) {
  if (process.env.LOCATION_TEST_MONGODB_URI) {
    const dbName = "treksync_location_test_" + randomUUID().replaceAll("-", "");
    await mongoose.connect(process.env.LOCATION_TEST_MONGODB_URI, { dbName, serverSelectionTimeoutMS: 4000 });
    t.after(async () => {
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await Promise.all(Object.values(models).map(model => model.init()));
    return;
  }
  const tables = new Map();
  for (const model of Object.values(models)) {
    const rows = new Map();
    tables.set(model, rows);
    const find = filter => [...rows.values()].filter(r => match(r, filter));
    const collection = model.collection;
    t.mock.method(collection, "insertOne", async row => {
      if (model === models.Session && find({ tripId: row.tripId, userId: row.userId, status: "active" }).length) {
        throw Object.assign(new Error("duplicate"), { code: 11000 });
      }
      rows.set(String(row._id), row);
      return { insertedId: row._id };
    });
    t.mock.method(collection, "find", filter => ({ toArray: async () => find(filter) }));
    t.mock.method(collection, "findOne", async filter => find(filter)[0] ?? null);
    function modify(filter, change, options = {}) {
      const old = find(filter)[0];
      if (!old && !options.upsert) return {};
      const row = old ? { ...old } : { ...filter, _id: new mongoose.Types.ObjectId(), ...change.$setOnInsert };
      Object.assign(row, change.$set);
      for (const [name, amount] of Object.entries(change.$inc ?? {})) row[name] += amount;
      rows.set(String(row._id), row);
      return { row, upsertedId: old ? null : row._id };
    }
    t.mock.method(collection, "findOneAndUpdate", async (...args) => modify(...args).row ?? null);
    t.mock.method(collection, "updateOne", async (...args) => modify(...args));
    function remove(filter) {
      const deleted = find(filter);
      for (const row of deleted) rows.delete(String(row._id));
      return deleted;
    }
    t.mock.method(collection, "findOneAndDelete", async filter => remove(filter)[0] ?? null);
    for (const method of ["deleteOne", "deleteMany"]) {
      t.mock.method(collection, method, async filter => ({ deletedCount: remove(filter).length }));
    }
  }
  t.mock.method(mongoose.connection, "transaction", async work => {
    const before = [...tables.values()].map(rows => [rows, new Map(rows)]);
    try { return await work() } catch (err) {
      for (const [rows, copy] of before) {
        rows.clear();
        for (const [key, row] of copy) rows.set(key, row);
      }
      throw err;
    }
  });
}
