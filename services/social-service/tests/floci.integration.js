import assert from "node:assert/strict";
import { after, test } from "node:test";
import sharp from "sharp";
import { baseUrl, bearer, request, expectError, membership, groupId, userId, otherUserId } from "./helpers/socialApi.js";
import { validateGroupMembership } from "../../group-service/src/grpc/groupHandlers.js";
import Group from "../../group-service/src/models/groupmodel.js";
import Media from "../src/models/media.model.js";
import { closeMediaStorage, deleteObject, getObject } from "../src/config/mediaStorage.js";

after(closeMediaStorage);

// Only the collection methods are in-memory. Use the actual Group Service
// handler on the loopback gRPC server, signed PUTs and the configured Floci bucket.
async function roundTrip(t, format) {
  const group = { members: [{ userId, role: "owner" }, { userId: otherUserId, role: "member" }] };
  t.mock.method(Group.collection, "findOne", async ({ _id }) => String(_id) === groupId ? group : null);
  membership.mock.mockImplementation(validateGroupMembership);
  let doc;
  const keys = new Set();
  t.after(async () => {
    for (const key of keys) await deleteObject(key);
  });
  const matches = filter => doc && Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));
  t.mock.method(Media.collection, "insertOne", async row => {
    doc = { ...row };
    keys.add(row.storageKey);
    return { insertedId: doc._id };
  });
  t.mock.method(Media.collection, "findOne", async filter => matches(filter) ? { ...doc } : null);
  t.mock.method(Media.collection, "find", filter => ({ toArray: async () => matches(filter) ? [{ ...doc }] : [] }));
  t.mock.method(Media.collection, "findOneAndUpdate", async (filter, update) => {
    if (!matches(filter)) return null;
    Object.assign(doc, update.$set);
    keys.add(doc.storageKey);
    keys.add(doc.thumbnailKey);
    return { ...doc };
  });
  t.mock.method(Media.collection, "deleteOne", async filter => {
    assert.ok(matches(filter));
    doc = null;
    return { deletedCount: 1 };
  });

  const path = "/groups/" + groupId + "/media";
  const bytes = await sharp({ create: { width: 480, height: 240, channels: 3, background: "teal" } })
    .toFormat(format).toBuffer();
  const body = { originalName: "trail." + format, mimeType: "image/" + format, sizeBytes: bytes.length };
  const start = await request("POST", path + "/upload-url", { body });
  assert.equal(start.status, 201, start.message);
  const { uploadUrl, mediaId } = start.data;
  const staged = doc.storageKey;
  const mediaPath = "/media/" + mediaId;
  const other = { authorization: bearer({ userId: otherUserId }) };
  const complete = () => request("POST", path + "/complete", { body: { mediaId } });
  assert.deepEqual((await request("GET", path)).data.media, []);
  expectError(await complete(), 409, "UPLOAD_MISSING");

  const origin = process.env.CLIENT_URL || "http://localhost:5173";
  const put = data => fetch(uploadUrl, {
    method: "PUT", headers: { "Content-Type": body.mimeType, Origin: origin }, body: data
  });
  const preflight = await fetch(uploadUrl, { method: "OPTIONS", headers: {
    Origin: origin, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type"
  } });
  assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
  const upload = await put(bytes);
  assert.equal(upload.status, 200);
  assert.equal(upload.headers.get("access-control-allow-origin"), origin);
  assert.equal((await fetch(uploadUrl.split("?")[0])).status, 403);
  expectError(await request("POST", path + "/complete", { ...other, body: { mediaId } }), 404, "MEDIA_NOT_FOUND");
  const result = await complete();
  assert.equal(result.status, 200, result.message);
  assert.equal(result.data.storageKey, undefined);
  assert.equal(result.data.thumbnailKey, undefined);
  assert.equal(await getObject(staged), null);
  assert.equal((await complete()).status, 200);
  assert.deepEqual((await request("GET", path, other)).data.media, [result.data]);
  const { downloadUrl } = (await request("GET", mediaPath + "/download-url", other)).data;
  const read = url => fetch(baseUrl + url, { headers: { Authorization: other.authorization } });
  const thumb = await read(result.data.thumbnailUrl);
  assert.equal(thumb.headers.get("content-type"), "image/webp");
  assert.equal((await sharp(await thumb.arrayBuffer()).metadata()).width, 320);

  // A second PUT can only change the untrusted staging object.
  assert.equal((await put(Buffer.alloc(bytes.length))).status, 200);
  const download = await read(downloadUrl);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get("content-type"), body.mimeType);
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
  expectError(await request("DELETE", mediaPath, other), 403, "DELETE_NOT_ALLOWED");
  group.members.pop();
  assert.equal((await read(downloadUrl)).status, 403);
  expectError(await request("GET", path, other), 403, "NOT_GROUP_MEMBER");
  expectError(await request("POST", path + "/upload-url", { ...other, body }), 403, "NOT_GROUP_MEMBER");

  const { storageKey, thumbnailKey } = doc;
  assert.equal((await request("DELETE", mediaPath)).status, 200);
  assert.equal(await getObject(storageKey), null);
  assert.equal(await getObject(thumbnailKey), null);
  expectError(await request("GET", mediaPath), 404, "MEDIA_NOT_FOUND");
}

for (const format of ["png", "jpeg", "webp"]) {
  test("private " + format + " round trip through Social Service and Floci", t => roundTrip(t, format));
}
