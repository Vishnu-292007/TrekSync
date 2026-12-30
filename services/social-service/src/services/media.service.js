import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import sharp from "sharp";
import Media, { pendingUploadSeconds } from "../models/media.model.js";
import { verifyGroupMembership } from "./group.service.js";
import { getMediaStorage, signUpload, getObject, putObject, deleteObject } from "../config/mediaStorage.js";

const uploadSeconds = 300;
const formats = new Map([["image/jpeg", "jpeg"], ["image/png", "png"], ["image/webp", "webp"]]);

function fail(statusCode, publicCode, publicMessage) {
  throw Object.assign(new Error(publicMessage), { statusCode, publicCode, publicMessage });
}

function id(value) {
  if (typeof value !== "string" || !mongoose.isObjectIdOrHexString(value)) {
    fail(400, "INVALID_ID", "A valid ID is required");
  }
  return value.toLowerCase();
}

function details(media) {
  const { _id, groupId, uploadedBy, originalName, mimeType, sizeBytes, createdAt } = media;
  return {
    mediaId: _id, groupId, uploadedBy, originalName, mimeType, sizeBytes, createdAt,
    thumbnailUrl: "/media/" + _id + "/thumbnail"
  };
}

export async function requestUpload(groupId, userId, body) {
  const { originalName, mimeType, sizeBytes } = body ?? {};
  groupId = id(groupId);
  if (typeof originalName !== "string" || !originalName.trim() ||
      originalName.length > 255 || /[\\/\x00-\x1f\x7f]/.test(originalName)) {
    fail(400, "INVALID_NAME", "A file name without a path is required");
  }
  if (!formats.has(mimeType)) fail(415, "INVALID_TYPE", "Only JPEG, PNG and WebP images are allowed");
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1) fail(400, "INVALID_SIZE", "Invalid image size");
  if (sizeBytes > getMediaStorage().maxBytes) fail(413, "IMAGE_TOO_LARGE", "Image exceeds the upload limit");

  await verifyGroupMembership(groupId, userId);
  const media = new Media({
    groupId, uploadedBy: userId, originalName, mimeType, sizeBytes, storageKey: "pending/" + randomUUID()
  });
  const uploadUrl = await signUpload(media, uploadSeconds);
  await media.save();
  return { mediaId: media._id, uploadUrl, expiresIn: uploadSeconds };
}

async function readImage(media) {
  const object = await getObject(media.storageKey);
  if (!object) fail(409, "UPLOAD_MISSING", "Upload the file before completing");
  if (object.ContentLength !== media.sizeBytes || object.ContentType !== media.mimeType ||
      object.ContentLength > getMediaStorage().maxBytes) {
    object.Body.destroy();
    fail(422, "UPLOAD_MISMATCH", "File does not match the upload request");
  }

  const bytes = await object.Body.transformToByteArray();
  if (bytes.length !== media.sizeBytes) fail(422, "UPLOAD_MISMATCH", "Incomplete image");
  try {
    const image = sharp(bytes, { limitInputPixels: 40000000, failOn: "warning" });
    const { format } = await image.metadata();
    if (format !== formats.get(media.mimeType)) throw new Error("Incorrect format");
    const thumbnail = await image.rotate().resize(320, 320, {
      fit: "inside", withoutEnlargement: true
    }).webp().toBuffer();
    return { bytes, thumbnail };
  } catch {
    fail(422, "INVALID_IMAGE", "Invalid, oversized or mismatched image");
  }
}

async function discard(...keys) {
  for (const key of keys) {
    try {
      await deleteObject(key);
    } catch (error) {
      console.warn("Media cleanup failed:", error.name);
    }
  }
}

export async function completeUpload(groupId, userId, mediaId) {
  const filter = { _id: id(mediaId), groupId: id(groupId), uploadedBy: userId.toLowerCase() };
  await verifyGroupMembership(filter.groupId, userId);
  const media = await Media.findOne(filter).select("+storageKey").lean();
  if (!media) fail(404, "MEDIA_NOT_FOUND", "Upload not found");
  if (media.status === "ready") return details(media);
  if (media.status !== "pending" || Date.now() - media.createdAt.getTime() >= pendingUploadSeconds * 1000) {
    fail(410, "UPLOAD_EXPIRED", "Request a new upload URL");
  }

  const { bytes, thumbnail } = await readImage(media);
  // The PUT URL can be reused until it expires. Publish a separate, verified
  // copy so replays cannot overwrite a completed image or a concurrent winner.
  const storageKey = "images/" + randomUUID();
  const thumbnailKey = storageKey + ".thumb.webp";
  try {
    await putObject(storageKey, bytes, media.mimeType);
    await putObject(thumbnailKey, thumbnail, "image/webp");
  } catch (error) {
    await discard(storageKey, thumbnailKey);
    throw error;
  }

  let ready;
  try {
    ready = await Media.findOneAndUpdate(
      { ...filter, status: "pending" },
      { $set: { storageKey, thumbnailKey, status: "ready" } },
      { returnDocument: "after" }
    ).lean();
  } catch (error) {
    // A lost MongoDB reply can occur after commit. Never erase a published copy.
    const published = await Media.exists({ _id: media._id, storageKey }).catch(() => undefined);
    if (published === null) await discard(storageKey, thumbnailKey);
    throw error;
  }
  if (!ready) {
    await discard(storageKey, thumbnailKey);
    fail(409, "UPLOAD_CHANGED", "Upload has already been processed");
  }
  await discard(media.storageKey);
  return details(ready);
}

export async function listMedia(groupId, userId, query) {
  const filter = { groupId: id(groupId), status: "ready" };
  const limit = Number(query.limit ?? 20);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) fail(400, "INVALID_LIMIT", "Invalid page size");
  await verifyGroupMembership(filter.groupId, userId);
  if (query.cursor !== undefined) {
    const cursor = await Media.findOne({ ...filter, _id: id(query.cursor) }).lean();
    if (!cursor) fail(400, "INVALID_CURSOR", "Invalid media cursor");
    filter.$or = [
      { createdAt: { $lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }
    ];
  }
  const items = await Media.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
  const hasMore = items.length > limit;
  if (hasMore) items.pop();
  return { media: items.map(details), hasMore, nextCursor: hasMore ? items.at(-1)._id : null };
}

async function authorizedMedia(mediaId, userId) {
  const media = await Media.findOne({ _id: id(mediaId), status: "ready" })
    .select("+storageKey +thumbnailKey").lean();
  if (!media) fail(404, "MEDIA_NOT_FOUND", "Image not found");
  await verifyGroupMembership(media.groupId, userId);
  return media;
}

export async function getMedia(mediaId, userId) {
  return details(await authorizedMedia(mediaId, userId));
}

export async function readMedia(mediaId, userId, thumbnail) {
  const media = await authorizedMedia(mediaId, userId);
  const key = thumbnail ? media.thumbnailKey : media.storageKey;
  const object = key && await getObject(key);
  if (!object) fail(404, "MEDIA_NOT_FOUND", "Image not found");
  return { stream: object.Body, type: thumbnail ? "image/webp" : media.mimeType };
}

export async function deleteMedia(mediaId, userId) {
  const media = await authorizedMedia(mediaId, userId);
  if (media.uploadedBy !== userId.toLowerCase()) fail(403, "DELETE_NOT_ALLOWED", "Only the uploader can delete this image");
  if (media.thumbnailKey) await deleteObject(media.thumbnailKey);
  await deleteObject(media.storageKey);
  await Media.deleteOne({ _id: media._id });
  return { mediaId: media._id };
}
