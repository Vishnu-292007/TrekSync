import { test } from "node:test";
import assert from "node:assert/strict";
import { arrived } from "../src/services/arrival.js";
import { gpsFix, pointFields, coordinates } from "../src/validators/location.js";
import { checkMembership } from "../src/grpc/membership.js";
import { relay } from "../src/workers/outbox.js";

const place = { ...pointFields({ name: "Camp", kind: "stop", coordinates: { latitude: 0, longitude: 0 } }),
  revisedAt: new Date(0) };
const fix = (ms, accuracyM = 5, lon = 0) => ({
  observedAt: new Date(ms), accuracyM, point: { type: "Point", coordinates: [lon, 0] }
});

test("arrivals require two reliable fixes in the current radius within 5 to 30 seconds", () => {
  assert.equal(arrived(fix(0), fix(5000), place), true);
  assert.equal(arrived(fix(0), fix(30000), place), true);
  for (const current of [fix(4999), fix(30001), fix(5000, 51), fix(5000, 10, 0.00085)]) {
    assert.equal(arrived(fix(0), current, place), false);
  }
  assert.equal(arrived(fix(-1), fix(5000), place), false);
  assert.equal(arrived(null, fix(5000), place), false);
});

test("GPS input round-trips GeoJSON order and rejects malformed fixes and map edits", () => {
  const now = Date.now();
  const data = { coordinates: { latitude: -43, longitude: 162 }, accuracyM: 7, seq: 1,
    observedAt: new Date(now).toISOString() };
  const parsed = gpsFix(data, now);
  assert.deepEqual(parsed.point.coordinates, [162, -43]);
  assert.deepEqual(coordinates(parsed.point), data.coordinates);
  for (const patch of [{ seq: 0 }, { seq: 1.1 }, { accuracyM: 0 }, { coordinates: { latitude: "0", longitude: 1 } },
    { observedAt: new Date(now - 30000).toISOString() }, { observedAt: new Date(now + 5001).toISOString() }]) {
    assert.throws(() => gpsFix({ ...data, ...patch }, now), { status: 400 });
  }
  for (const input of [{}, { groupId: "a" }, { radiusM: 0 }, { order: -1 }, { kind: "unknown" }]) {
    assert.throws(() => pointFields(input, true), { status: 400 });
  }
});

test("incomplete membership replies fail closed without treating an outage as deletion", async () => {
  const tripId = "1".repeat(24);
  const userId = "2".repeat(24);
  const trip = { trip_exists: true, is_participant: true, trip_status: "ongoing", group_id: "3".repeat(24) };
  await assert.rejects(checkMembership(tripId, userId, async () => ({})), { status: 503 });
  await assert.rejects(checkMembership(tripId, userId, async method =>
    method === "ValidateTripMembership" ? trip : { group_exists: true }), { status: 503 });
  const closed = await checkMembership(tripId, userId, async () => ({ ...trip, trip_status: "completed" }));
  assert.deepEqual(closed, { allowed: false, closed: true });
  const removed = await checkMembership(tripId, userId, async () => ({ trip_exists: false }));
  assert.deepEqual(removed, { allowed: false, deleted: true });
});

test("outbox retry preserves the same event identity and only releases its own lease", async () => {
  const row = { _id: "row", status: "pending", attempts: 0, eventId: "fixed", occurredAt: new Date(),
    eventType: "location.updated", data: { reason: "signal_recovered" } };
  const model = {
    async findOneAndUpdate(filter, update) {
      if (row.status !== "pending") return null;
      assert.ok(filter.$or.some(rule => rule.status === "processing" && rule.lockedUntil.$lte instanceof Date));
      Object.assign(row, update.$set);
      row.attempts++;
      return row;
    },
    async updateOne(filter, change) {
      assert.ok(filter.lockToken);
      assert.deepEqual(filter, { _id: row._id, lockToken: row.lockToken });
      Object.assign(row, change.$set);
    }
  };
  const attempts = [];
  async function publish(...args) {
    attempts.push(args);
    if (attempts.length === 1) throw new Error("unavailable");
  }
  await relay(publish, model);
  assert.equal(row.status, "pending");
  assert.equal(row.lockToken, null);
  await relay(publish, model);
  assert.equal(row.status, "published");
  assert.deepEqual(attempts[0], [row.eventType, "location-service", row.data,
    { eventId: "fixed", occurredAt: row.occurredAt }]);
  assert.deepEqual(attempts[1], attempts[0]);
});
