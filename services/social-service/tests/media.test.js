import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Readable } from "node:stream";
import { S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import Media from "../src/models/media.model.js";
import { closeMediaStorage } from "../src/config/mediaStorage.js";
import { request, expectError, membership, groupId, userId, otherUserId, bearer } from "./helpers/socialApi.js";

const path = "/groups/" + groupId + "/media";
const body = { originalName: "hill.jpg", mimeType: "image/jpeg", sizeBytes: 100 };
const image = new Media({ ...body, groupId, uploadedBy: userId, storageKey: "pending/test" });
const mediaPath = "/media/" + image.id;

before(() => {
  process.env.FLOCI_ENDPOINT = "http://127.0.0.1:4566";
  process.env.FLOCI_BUCKET = "treksync-media";
  process.env.MEDIA_MAX_BYTES = "1000";
});
after(closeMediaStorage);

test("all media routes require authentication", async () => {
  for (const [method, url] of [
    ["POST", path + "/upload-url"], ["POST", path + "/complete"], ["GET", path],
    ["GET", mediaPath], ["GET", mediaPath + "/download-url"], ["GET", mediaPath + "/download"],
    ["GET", mediaPath + "/thumbnail"], ["DELETE", mediaPath]
  ]) {
    expectError(await request(method, url, { authorization: null }), 401, "AUTH_HEADER_MISSING");
  }
  assert.equal(membership.mock.callCount(), 0);
});

test("invalid upload metadata is rejected before any membership call", async () => {
  for (const [overrides, status, code] of [
    [{ originalName: "../secret" }, 400, "INVALID_NAME"],
    [{ mimeType: "image/svg+xml" }, 415, "INVALID_TYPE"],
    [{ sizeBytes: 0 }, 400, "INVALID_SIZE"],
    [{ sizeBytes: 1001 }, 413, "IMAGE_TOO_LARGE"]
  ]) {
    expectError(await request("POST", path + "/upload-url", { body: { ...body, ...overrides } }), status, code);
  }
  expectError(await request("POST", path + "/complete", { body: { mediaId: {} } }), 400, "INVALID_ID");
  assert.equal(membership.mock.callCount(), 0);
});

test("signed PUT is scoped to staging, content length and type, and the authenticated uploader", async t => {
  const insert = t.mock.method(Media.collection, "insertOne", async doc => ({ insertedId: doc._id }));
  const result = await request("POST", path + "/upload-url", { body: { ...body, uploadedBy: otherUserId } });
  assert.equal(result.status, 201);
  const [doc] = insert.mock.calls[0].arguments;
  assert.equal(doc.uploadedBy, userId);
  assert.equal(doc.status, "pending");
  const url = new URL(result.data.uploadUrl);
  assert.equal(url.origin, process.env.FLOCI_ENDPOINT);
  assert.equal(url.pathname, "/treksync-media/" + doc.storageKey);
  assert.match(doc.storageKey, /^pending\/[a-f0-9-]+$/);
  assert.equal(url.searchParams.get("X-Amz-Expires"), "300");
  assert.equal(url.searchParams.get("X-Amz-SignedHeaders"), "content-length;content-type;host");
});

test("non-members cannot upload, complete, list, read or delete", async t => {
  membership.mock.mockImplementation((_, done) => done(null, { group_exists: true, is_member: false }));
  t.mock.method(Media.collection, "findOne", async () => ({ ...image.toObject(), status: "ready" }));
  const storage = t.mock.method(S3Client.prototype, "send", async () => {});
  for (const [method, url] of [
    ["POST", path + "/upload-url"], ["POST", path + "/complete"], ["GET", path],
    ["GET", mediaPath], ["GET", mediaPath + "/download-url"], ["GET", mediaPath + "/download"],
    ["GET", mediaPath + "/thumbnail"], ["DELETE", mediaPath]
  ]) {
    expectError(await request(method, url, { body: method === "POST" ? { ...body, mediaId: image.id } : undefined }),
      403, "NOT_GROUP_MEMBER");
  }
  assert.equal(storage.mock.callCount(), 0);
});

test("completion checks uploader and group, and rejects missing, mismatched and fake images", async t => {
  const lookup = t.mock.method(Media.collection, "findOne", async () => null);
  const storage = t.mock.method(S3Client.prototype, "send", async () => { throw new Error("offline"); });
  const complete = () => request("POST", path + "/complete", { body: { mediaId: image.id } });
  expectError(await complete(), 404, "MEDIA_NOT_FOUND");
  assert.deepEqual(lookup.mock.calls[0].arguments[0], { _id: image._id, groupId, uploadedBy: userId });
  assert.equal(storage.mock.callCount(), 0);
  lookup.mock.mockImplementation(() => ({ ...image.toObject(), createdAt: new Date() }));
  expectError(await complete(), 503, "SERVICE_UNAVAILABLE");
  storage.mock.mockImplementationOnce(() => { throw Object.assign(new Error(), { name: "NoSuchKey" }); });
  expectError(await complete(), 409, "UPLOAD_MISSING");
  storage.mock.mockImplementationOnce(() => ({ ContentLength: 99, Body: Readable.from([]) }));
  expectError(await complete(), 422, "UPLOAD_MISMATCH");
  storage.mock.mockImplementationOnce(() => ({
    ContentLength: 100, ContentType: body.mimeType,
    Body: { transformToByteArray: async () => Buffer.alloc(100) }
  }));
  expectError(await complete(), 422, "INVALID_IMAGE");
});

test("another member can view the metadata but cannot delete the image", async t => {
  t.mock.method(Media.collection, "findOne", async () => ({ ...image.toObject(), status: "ready" }));
  const authorization = bearer({ userId: otherUserId });
  const result = await request("GET", mediaPath, { authorization });
  assert.equal(result.status, 200);
  assert.equal(result.data.storageKey, undefined);
  expectError(await request("DELETE", mediaPath, { authorization }), 403, "DELETE_NOT_ALLOWED");
});

test("expired reservations are rejected even before the database TTL sweep", async t => {
  t.mock.method(Media.collection, "findOne", async () => ({ ...image.toObject(), createdAt: new Date(0) }));
  const storage = t.mock.method(S3Client.prototype, "send", async () => {});
  expectError(await request("POST", path + "/complete", { body: { mediaId: image.id } }), 410, "UPLOAD_EXPIRED");
  assert.equal(storage.mock.callCount(), 0);
});

test("failed publication cleans up only copies known to be unpublished", async t => {
  const bytes = await sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } }).jpeg().toBuffer();
  const pending = { ...image.toObject(), sizeBytes: bytes.length, createdAt: new Date() };
  t.mock.method(Media.collection, "findOne", async () => pending);
  t.mock.method(Media.collection, "findOneAndUpdate", async () => { throw new Error("lost reply"); });
  const published = t.mock.method(Media, "exists", async () => null);
  const writes = [];
  const deletes = [];
  t.mock.method(S3Client.prototype, "send", async command => {
    switch (command.constructor.name) {
      case "GetObjectCommand":
        return { ContentLength: bytes.length, ContentType: body.mimeType,
          Body: { transformToByteArray: async () => bytes } };
      case "PutObjectCommand": writes.push(command.input.Key); break;
      case "DeleteObjectCommand": deletes.push(command.input.Key); break;
    }
  });
  const complete = () => request("POST", path + "/complete", { body: { mediaId: image.id } });
  expectError(await complete(), 500, "INTERNAL_SERVER_ERROR");
  assert.equal(writes.length, 2);
  assert.deepEqual(deletes, writes);
  published.mock.mockImplementation(async () => ({ _id: image._id }));
  expectError(await complete(), 500, "INTERNAL_SERVER_ERROR");
  assert.equal(writes.length, 4);
  assert.equal(deletes.length, 2);
});
