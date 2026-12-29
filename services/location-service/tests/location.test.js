import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { generateKeyPairSync } from "node:crypto";
import jwt from "jsonwebtoken";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import { io } from "socket.io-client";
import Trip from "../../trip-service/src/models/trip.model.js";
import Group from "../../group-service/src/models/groupmodel.js";
import { validateTripMembership } from "../../trip-service/src/grpc/server.js";
import { validateGroupMembership } from "../../group-service/src/grpc/groupHandlers.js";
import { createApp } from "../src/app.js";
import { createLocationService } from "../src/services/location.service.js";
import { createMembershipClient } from "../src/grpc/membership.js";
import { createAuthenticator } from "../src/middleware/auth.js";
import { locationSockets } from "../src/socket/location.socket.js";
import { Outbox, Record } from "../src/models/location.models.js";
import { testDatabase } from "./helpers/database.js";

const [owner, peer, outsider, groupId, tripId, secondTrip, otherGroup, thirdTrip] =
  Array.from({ length: 8 }, (_, i) => String(i + 1).repeat(24));

test("trip-scoped sharing across HTTP, gRPC and Socket.IO", { timeout: 25000 }, async t => {
  await testDatabase(t);
  const trip = { groupId, createdBy: owner, status: "ongoing", participantIds: [peer] };
  const trips = new Map([[tripId, trip], [secondTrip, { ...trip, participantIds: [outsider] }],
    [thirdTrip, { ...trip, groupId: otherGroup, participantIds: [] }]]);
  const groups = new Map([[groupId, [owner, peer, outsider]], [otherGroup, [owner]]]);
  t.mock.method(Trip.collection, "findOne", async filter => trips.get(String(filter._id)) ?? null);
  t.mock.method(Group.collection, "findOne", async filter => ({
    members: groups.get(String(filter._id)).map(userId => ({ userId, role: "member" }))
  }));
  const rpc = new grpc.Server();
  for (const [name, service, handler] of [
    ["trip", "TripService", { ValidateTripMembership: validateTripMembership }],
    ["group", "GroupService", { ValidateGroupMembership: validateGroupMembership }]
  ]) {
    const file = fileURLToPath(new URL("../../../shared/proto/" + name + ".proto", import.meta.url));
    const proto = grpc.loadPackageDefinition(protoLoader.loadSync(file, { keepCase: true }));
    rpc.addService(proto[name][service].service, handler);
  }
  const port = await new Promise((resolve, reject) => rpc.bindAsync("127.0.0.1:0",
    grpc.ServerCredentials.createInsecure(), (err, p) => err ? reject(err) : resolve(p)));
  const address = "127.0.0.1:" + port;
  const access = createMembershipClient({ TRIP_GRPC_ADDRESS: address, GROUP_GRPC_ADDRESS: address },
    grpc.credentials.createInsecure());
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const authenticate = createAuthenticator(publicKey);
  const token = userId => jwt.sign({ userId }, privateKey, { algorithm: "RS256", expiresIn: "5m" });
  let now = Date.now();
  const service = createLocationService({ access, clock: () => now });
  const notify = scope => void sockets.refresh(scope);
  const server = createServer(createApp({ service, authenticate, notify, ready: () => true }));
  const sockets = locationSockets(server, { authenticate, access, origin: "http://localhost:5173" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const clients = [];
  t.after(async () => {
    for (const socket of clients) socket.disconnect();
    await new Promise(resolve => sockets.io.close(resolve));
    access.close();
    rpc.forceShutdown();
  });

  async function call(user, method, url, status, body) {
    const headers = { "Content-Type": "application/json" };
    if (user) headers.Authorization = "Bearer " + token(user);
    const res = await fetch(base + "/api/v1" + url, { method, headers, body: JSON.stringify(body) });
    const result = res.status === 204 ? {} : await res.json();
    assert.equal(res.status, status, method + " " + url + " " + result.message);
    return result.data;
  }
  function client(user) {
    const socket = io(base + "/location", { auth: { token: token(user) },
      path: "/location/socket.io", transports: ["websocket"], forceNew: true, reconnection: false });
    clients.push(socket);
    return socket;
  }
  const root = "/trips/" + tripId;
  const points = root + "/location-points";
  const map = root + "/locations";
  const start = root + "/location-sessions";
  const coordinates = { latitude: 13.0827, longitude: 80.2707 };
  const fix = (seq, durationSeconds = 300) =>
    ({ coordinates, accuracyM: 5, seq, durationSeconds, observedAt: new Date(now).toISOString() });
  const subscribe = (socket, tripId) => socket.timeout(3000).emitWithAck("location:subscribe", { tripId });
  const watcher = client(peer);
  const denied = client(outsider);
  assert.equal((await subscribe(watcher, tripId)).success, true);
  assert.equal((await subscribe(denied, tripId)).success, false);
  assert.equal((await subscribe(denied, secondTrip)).success, true);
  let leaks = 0;
  denied.on("location:changed", () => leaks++);
  await call(null, "GET", map, 401);
  await call(outsider, "GET", map, 403);
  await call(peer, "GET", "/trips/" + thirdTrip + "/locations", 403);
  const point = { name: "Trail", kind: "destination", coordinates };
  await call(peer, "POST", points, 403, point);
  const place = await call(owner, "POST", points, 201, point);
  await call(owner, "PATCH", "/trips/" + secondTrip + "/location-points/" + place.id, 404, { name: "Cross trip" });
  await call(owner, "POST", start, 400, { ...fix(1), coordinates: { latitude: 91, longitude: 1 } });
  const signal = once(watcher, "location:changed");
  const session = await call(owner, "POST", start, 201, fix(1));
  assert.deepEqual(await signal, []);
  await call(owner, "POST", start, 409, fix(1));
  const update = "/location-sessions/" + session.sessionId + "/update";
  const stop = "/location-sessions/" + session.sessionId + "/stop";
  now += 6000;
  await call(peer, "POST", update, 404, fix(2));
  await call(peer, "POST", stop, 204);
  await call(owner, "POST", update, 200, fix(2));
  await call(owner, "POST", update, 409, fix(2));
  await call(owner, "POST", update, 409, fix(3));
  await call(owner, "PATCH", points + "/" + place.id, 200, { ...point, name: "Renamed", radiusM: 100 });
  assert.equal((await call(owner, "GET", map, 200)).arrivals.length, 1);
  now += 6000;
  await call(owner, "POST", update, 200, fix(3));
  const first = await call(owner, "GET", map, 200);
  assert.equal(first.arrivals.length, 1);
  assert.equal(first.points.length, 1);
  const seen = await call(peer, "GET", map, 200);
  assert.deepEqual(seen.members[0].coordinates, coordinates);
  assert.equal(seen.arrivals.length, 0);
  assert.equal((await call(owner, "GET", "/trips/" + secondTrip + "/locations", 200)).members.length, 0);
  assert.equal((await Record.find({}).lean()).length, 1);
  now += 31000;
  assert.equal((await call(peer, "GET", map, 200)).members.length, 0);
  await call(owner, "POST", update, 200, fix(4));
  const lost = once(watcher, "location:access-lost");
  trip.participantIds = [];
  await sockets.refresh();
  await lost;
  await call(peer, "GET", map, 403);
  assert.equal(leaks, 0);
  const events = await Outbox.find({}).lean();
  assert.deepEqual(events.map(e => e.eventType).sort(), [
    "location.arrived", "location.destination.added", "location.shared", "location.updated"
  ]);
  assert.doesNotMatch(JSON.stringify(events), /latitude|longitude|coordinates|13\.0827/);
  await call(owner, "PATCH", points + "/" + place.id, 200, { radiusM: 120 });
  assert.equal((await call(owner, "GET", map, 200)).arrivals.length, 0);

  await call(owner, "POST", stop, 204);
  await call(owner, "POST", stop, 204);
  await call(owner, "POST", update, 404, fix(5));
  assert.equal((await Record.find({}).lean()).length, 0);
  await call(owner, "POST", start, 201, fix(1, 10));
  now += 11000;
  assert.deepEqual((await call(owner, "GET", start, 200)).sessions, []);
  await service.sweep(notify);
  const stops = await Outbox.find({ eventType: "location.sharing.stopped" }).lean();
  assert.deepEqual(stops.map(s => s.data.reason).sort(), ["expired", "manual"]);
  await call(owner, "DELETE", points + "/" + place.id, 204);
  const active = await call(owner, "POST", start, 201, fix(1));
  groups.set(groupId, [peer]);
  await call(owner, "GET", map, 403);
  rpc.forceShutdown();
  await call(owner, "GET", map, 503);
  await call(owner, "POST", "/location-sessions/" + active.sessionId + "/stop", 204);
  assert.equal((await Record.find({}).lean()).length, 0);
});
