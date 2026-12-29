import { authorize } from "../grpc/membership.js";
import { coordinates, fail, freshMs, gpsFix, id, integer, pointFields } from "../validators/location.js";
import { arrived } from "./arrival.js";
import { repository } from "../repositories/location.repository.js";

const scopeOf = ({ tripId, groupId }) => ({ tripId, groupId });
const sessionInfo = ({ _id, userId, startedAt, expiresAt }) =>
  ({ sessionId: String(_id), userId, startedAt, expiresAt });
const pointInfo = ({ _id, name, kind, order, radiusM, point }) =>
  ({ id: String(_id), name, kind, order, radiusM, coordinates: coordinates(point) });

export async function forEachLimited(values, fn) {
  const iterator = values.values();
  async function run() {
    for (const value of iterator) await fn(value);
  }
  await Promise.all(Array.from({ length: Math.min(values.length, 8) }, run));
}

export function createLocationService({ access, db = repository, maxDuration = 86400, clock = Date.now }) {
  async function end(filter, reason, now) {
    const stoppedAt = new Date(now);
    const row = await db.changeSession({ ...filter, status: "active" },
      { status: "stopped", stoppedAt, stopReason: reason });
    if (!row) return null;
    await db.eraseFix(row._id);
    await db.enqueue("location.sharing.stopped", row, { sessionId: row._id, reason, stoppedAt });
    return scopeOf(row);
  }

  async function saveFix(session, fix, now) {
    const sessionId = session._id;
    const previous = await db.previous(sessionId);
    if (previous && previous.observedAt >= fix.observedAt) fail(409, "STALE_FIX", "Old observation");
    if (fix.observedAt.getTime() + freshMs <= now) fail(409, "STALE_FIX", "Observation expired");
    const scope = scopeOf(session);
    const owner = { ...scope, userId: session.userId };
    const expiresAt = new Date(Math.min(session.expiresAt.getTime(), fix.observedAt.getTime() + freshMs));
    await db.saveFix({ ...owner, sessionId, ...fix, receivedAt: new Date(now), expiresAt });

    if (fix.seq === 1) {
      return db.enqueue("location.shared", scope, { sessionId, userId: session.userId, expiresAt: session.expiresAt });
    }
    if (!previous || previous.expiresAt <= now) {
      return db.enqueue("location.updated", scope, { sessionId, reason: "signal_recovered" });
    }
    for (const place of await db.points(scope)) {
      if (!arrived(previous, fix, place)) continue;
      const row = { ...owner, pointId: place._id, revision: place.revision, arrivedAt: new Date(now) };
      const arrivalId = await db.recordArrival(row);
      if (arrivalId) await db.enqueue("location.arrived", scope, { ...row, arrivalId });
    }
  }

  async function start(tripId, userId, body) {
    const duration = integer(body?.durationSeconds, 1, maxDuration, "Duration");
    const fix = gpsFix(body, clock());
    if (fix.seq !== 1) fail(400, "INVALID_SEQUENCE", "Start with sequence 1");
    const scope = scopeOf(await authorize(access, id(tripId), userId));
    const owner = { ...scope, userId };
    return db.transaction(async () => {
      const now = clock();
      await end({ ...owner, expiresAt: { $lte: new Date(now) } }, "expired", now);
      const row = await db.createSession({ ...owner, startedAt: new Date(now),
        expiresAt: new Date(now + duration * 1000), lastSeq: 1 });
      await saveFix(row, fix, now);
      return { scope, data: sessionInfo(row) };
    });
  }

  async function update(sessionId, userId, body) {
    const fix = gpsFix(body, clock());
    const owned = { _id: id(sessionId), userId, status: "active" };
    const prior = await db.findSession(owned);
    if (!prior) fail(404, "SESSION_NOT_FOUND", "No active sharing session");
    const scope = scopeOf(await authorize(access, prior.tripId, userId));
    if (scope.groupId !== prior.groupId) fail(403, "TRIP_ACCESS_DENIED", "Trip access denied");
    return db.transaction(async () => {
      const now = clock();
      const row = await db.changeSession({
        ...owned, ...scope, expiresAt: { $gt: new Date(now) }, lastSeq: { $lt: fix.seq }
      }, { lastSeq: fix.seq });
      if (!row) fail(409, "STALE_SESSION", "Session ended or sequence already processed");
      await saveFix(row, fix, now);
      return { scope, data: { ...sessionInfo(row), seq: fix.seq } };
    });
  }

  // Revocation must work even during an upstream outage.
  async function stop(sessionId, userId) {
    const filter = { _id: id(sessionId), userId };
    return db.transaction(() => end(filter, "manual", clock()));
  }

  async function checkSharer(row) {
    const decision = await access.check(row.tripId, row.userId);
    if (decision.allowed && decision.groupId === row.groupId) return true;
    await db.transaction(() => end({ ...scopeOf(row), _id: row._id }, "revoked", clock()));
    return false;
  }

  async function snapshot(tripId, userId, sessionsOnly = false) {
    const viewer = await authorize(access, id(tripId), userId);
    const scope = scopeOf(viewer);
    const candidates = await db.sessions({ ...scope, status: "active", expiresAt: { $gt: new Date(clock()) } });
    const allowed = new Set();
    await forEachLimited(candidates, async row => {
      if (row.userId === userId || await checkSharer(row)) allowed.add(String(row._id));
    });
    const live = candidates.filter(row => allowed.has(String(row._id)) && row.expiresAt > clock());
    const sessions = live.map(sessionInfo);
    if (sessionsOnly) return { sessions };
    const [points, arrivals, records] = await Promise.all([
      db.points(scope), db.arrivals({ ...scope, userId }), db.records(scope, [...allowed], new Date(clock()))
    ]);
    const now = clock();
    return {
      ...scope, viewerId: userId, canManage: viewer.manager, maxDuration, serverTime: new Date(now),
      sessions: sessions.filter(s => s.expiresAt > now),
      points: points.map(pointInfo),
      members: records.filter(record => record.expiresAt > now).map(record => ({
        userId: record.userId, sessionId: String(record.sessionId), coordinates: coordinates(record.point),
        accuracyM: record.accuracyM, observedAt: record.observedAt, expiresAt: record.expiresAt
      })),
      arrivals: arrivals.map(({ _id, pointId, arrivedAt }) => ({ id: String(_id), pointId: String(pointId), arrivedAt }))
    };
  }

  async function listPoints(tripId, userId) {
    const scope = scopeOf(await authorize(access, id(tripId), userId));
    return (await db.points(scope)).map(pointInfo);
  }

  async function writePoint(tripId, userId, body, pointId) {
    const fields = pointFields(body, pointId !== undefined);
    const scope = scopeOf(await authorize(access, id(tripId), userId, true));
    return db.transaction(async () => {
      const revisedAt = new Date(clock());
      if (pointId === undefined) {
        const row = await db.createPoint({ ...scope, ...fields, createdBy: userId, revisedAt });
        if (row.kind === "destination") {
          await db.enqueue("location.destination.added", scope, { pointId: row._id, createdBy: userId });
        }
        return { scope, data: pointInfo(row) };
      }
      const filter = { ...scope, _id: id(pointId) };
      const previous = await db.findPoint(filter);
      if (!previous) fail(404, "POINT_NOT_FOUND", "Unknown map point");
      const update = { $set: { ...fields } };
      const moved = fields.point?.coordinates.some((value, i) => value !== previous.point.coordinates[i]);
      if (moved || (fields.radiusM !== undefined && fields.radiusM !== previous.radiusM)) {
        update.$inc = { revision: 1 };
        update.$set.revisedAt = revisedAt;
      }
      const row = await db.changePoint(filter, update);
      if (!row) fail(404, "POINT_NOT_FOUND", "Unknown map point");
      if (update.$inc) await db.clearArrivals({ ...scope, pointId: row._id });
      if (row.kind === "destination" && previous.kind !== "destination") {
        await db.enqueue("location.destination.added", scope, { pointId: row._id, createdBy: userId });
      }
      return { scope, data: pointInfo(row) };
    });
  }

  async function removePoint(tripId, userId, pointId) {
    const scope = scopeOf(await authorize(access, id(tripId), userId, true));
    return db.transaction(async () => {
      const row = await db.removePoint({ ...scope, _id: id(pointId) });
      if (!row) fail(404, "POINT_NOT_FOUND", "Unknown map point");
      await db.clearArrivals({ ...scope, pointId: row._id });
      return scope;
    });
  }

  async function sweep(notify, checkAccess = true) {
    const filter = { status: "active" };
    if (!checkAccess) filter.expiresAt = { $lte: new Date(clock()) };
    await forEachLimited(await db.sessions(filter), async row => {
      try {
        if (row.expiresAt <= clock()) {
          const scope = await db.transaction(() => end({ ...scopeOf(row), _id: row._id }, "expired", clock()));
          if (scope) notify(scope);
        } else if (checkAccess && !(await checkSharer(row))) notify(scopeOf(row));
      } catch (error) {
        console.warn("Location sweep deferred", error.publicCode ?? error.name);
      }
    });
  }

  async function cleanupTrips() {
    await forEachLimited(await db.tripOwners(), async ({ _id: tripId, userId }) => {
      const result = await access.check(tripId, userId);
      if (result.closed || result.deleted) {
        await db.clearArrivals({ tripId });
        if (result.deleted) await db.clearPoints(tripId);
      }
    });
  }

  return { start, update, stop, snapshot, listPoints, writePoint, removePoint, sweep, cleanupTrips };
}
