import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDB } from "../src/config/db.js";

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("health stays available while MongoDB is disconnected", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    message: "Social Service is running",
    data: null,
  });
});

test("readiness fails while MongoDB is disconnected", async () => {
  const response = await fetch(`${baseUrl}/ready`);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, "DATABASE_UNAVAILABLE");
});

test("readiness succeeds when MongoDB is connected", async (t) => {
  t.mock.getter(mongoose, "connection", () => ({ readyState: 1 }));
  const response = await fetch(`${baseUrl}/ready`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
});

test("unknown routes return a JSON error without echoing query parameters", async () => {
  const response = await fetch(`${baseUrl}/missing?token=private`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Route not found",
    error: { code: "ROUTE_NOT_FOUND" },
  });
});

test("invalid JSON returns a safe 400 response", async () => {
  const response = await fetch(`${baseUrl}/groups/example/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"private":',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Invalid JSON body",
    error: { code: "INVALID_JSON" },
  });
});

test("an oversized request retains its 413 status", async () => {
  const response = await fetch(`${baseUrl}/groups/example/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "a".repeat(1024 * 101) }),
  });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error.code, "INVALID_REQUEST");
});

test("unexpected errors do not expose internal details", async (t) => {
  t.mock.getter(mongoose, "connection", () => {
    throw new Error("private driver error");
  });
  t.mock.method(console, "error", () => {});
  const response = await fetch(`${baseUrl}/ready`);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Internal server error",
    error: { code: "INTERNAL_SERVER_ERROR" },
  });
});

test("MongoDB startup requires a connection string", async () => {
  await assert.rejects(connectDB(" "), /MONGODB_URI/);
});

test("startup prefers MONGODB_URI and supports existing MONGODB_URL files", async t => {
  const current = "mongodb://localhost/current";
  const legacy = "mongodb://localhost/legacy";
  t.mock.property(process, "env", { MONGODB_URI: current, MONGODB_URL: legacy });
  const connect = t.mock.method(mongoose, "connect", async () => {});

  await connectDB();
  delete process.env.MONGODB_URI;
  await connectDB();
  assert.deepEqual(connect.mock.calls.map(call => call.arguments[0]), [current, legacy]);
});

test("startup error messages omit MongoDB credentials", async (t) => {
  t.mock.method(mongoose, "connect", async (uri) => {
    throw new Error(`Connection failed for ${uri}`);
  });
  await assert.rejects(connectDB("mongodb://user:private@localhost/test"), (err) => {
    assert.match(err.message, /Could not connect to MongoDB/);
    assert.doesNotMatch(err.message, /private/);
    return true;
  });
});
