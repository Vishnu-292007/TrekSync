import {
  DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let storage;
const dockerEndpoint = "http://floci:4566";
const loopback = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function getMediaStorage() {
  if (storage) return storage;
  const { FLOCI_ENDPOINT, FLOCI_BUCKET = "treksync-media", MEDIA_MAX_BYTES } = process.env;
  const uploadEndpoint = process.env.FLOCI_PUBLIC_ENDPOINT || FLOCI_ENDPOINT;
  const maxBytes = Number(MEDIA_MAX_BYTES ?? 10 * 1024 * 1024);
  // Keep the emulator local. The internal Docker hostname is never a browser URL.
  if ((FLOCI_ENDPOINT !== dockerEndpoint && !loopback.test(FLOCI_ENDPOINT)) ||
      !loopback.test(uploadEndpoint) || !URL.canParse(uploadEndpoint) || !URL.canParse(FLOCI_ENDPOINT) ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(FLOCI_BUCKET) ||
      !Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw Object.assign(new Error("Invalid local media configuration"), { statusCode: 503 });
  }

  const options = {
    region: "us-east-1",
    forcePathStyle: true,
    credentials: { accessKeyId: "test", secretAccessKey: "test" },
    requestChecksumCalculation: "WHEN_REQUIRED",
    maxAttempts: 2
  };
  const client = new S3Client({ ...options, endpoint: FLOCI_ENDPOINT });
  // The host is part of the signature. Sign for the browser's origin directly.
  const signer = uploadEndpoint === FLOCI_ENDPOINT ? client :
    new S3Client({ ...options, endpoint: uploadEndpoint });
  storage = { client, signer, bucket: FLOCI_BUCKET, maxBytes };
  return storage;
}

export function closeMediaStorage() {
  if (storage && storage.signer !== storage.client) storage.signer.destroy();
  storage?.client.destroy();
  storage = undefined;
}

export async function signUpload(media, expiresIn) {
  const { signer, bucket } = getMediaStorage();
  const command = new PutObjectCommand({
    Bucket: bucket, Key: media.storageKey, ContentType: media.mimeType,
    ContentLength: media.sizeBytes
  });
  return getSignedUrl(signer, command, {
    expiresIn, signableHeaders: new Set(["content-type", "content-length"])
  });
}

async function send(Command, params) {
  const { client, bucket } = getMediaStorage();
  try {
    return await client.send(new Command({ Bucket: bucket, ...params }), {
      abortSignal: AbortSignal.timeout(15000)
    });
  } catch (cause) {
    if (cause.name === "NoSuchKey") return null;
    throw Object.assign(new Error("Media storage unavailable", { cause }), { statusCode: 503 });
  }
}

export const getObject = (Key) => send(GetObjectCommand, { Key });
export const putObject = (Key, Body, ContentType) => send(PutObjectCommand, { Key, Body, ContentType });
export const deleteObject = (Key) => send(DeleteObjectCommand, { Key });
