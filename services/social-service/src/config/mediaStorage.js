
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let storage;

const DOCKER_ENDPOINT = "http://floci:4566";
const LOCAL_ENDPOINT = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function createS3Client(endpoint) {
  return new S3Client({
    endpoint,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: {
      accessKeyId: "test",
      secretAccessKey: "test"
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    maxAttempts: 2
  });
}

export function getMediaStorage() {
  if (storage) return storage;

  const {
    FLOCI_ENDPOINT,
    FLOCI_PUBLIC_ENDPOINT,
    FLOCI_BUCKET = "treksync-media",
    MEDIA_MAX_BYTES
  } = process.env;

  const uploadEndpoint =
    FLOCI_PUBLIC_ENDPOINT || FLOCI_ENDPOINT;

  const maxBytes = Number(
    MEDIA_MAX_BYTES ?? 10 * 1024 * 1024
  );

  if (
    (
      FLOCI_ENDPOINT !== DOCKER_ENDPOINT &&
      !LOCAL_ENDPOINT.test(FLOCI_ENDPOINT ?? "")
    ) ||
    !LOCAL_ENDPOINT.test(uploadEndpoint ?? "") ||
    !URL.canParse(FLOCI_ENDPOINT) ||
    !URL.canParse(uploadEndpoint) ||
    !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(FLOCI_BUCKET) ||
    !Number.isSafeInteger(maxBytes) ||
    maxBytes < 1
  ) {
    throw Object.assign(
      new Error("Invalid local media configuration"),
      { statusCode: 503 }
    );
  }

  const client = createS3Client(FLOCI_ENDPOINT);

  const signer =
    uploadEndpoint === FLOCI_ENDPOINT
      ? client
      : createS3Client(uploadEndpoint);

  storage = {
    client,
    signer,
    bucket: FLOCI_BUCKET,
    maxBytes
  };

  return storage;
}

export function closeMediaStorage() {
  if (!storage) return;

  if (storage.signer !== storage.client) {
    storage.signer.destroy();
  }

  storage.client.destroy();
  storage = undefined;
}

export async function signUpload(media, expiresIn) {
  const { signer, bucket } = getMediaStorage();

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: media.storageKey,
    ContentType: media.mimeType,
    ContentLength: media.sizeBytes
  });

  return getSignedUrl(signer, command, {
    expiresIn,
    signableHeaders: new Set([
      "content-type",
      "content-length"
    ])
  });
}

async function send(Command, params) {
  const { client, bucket } = getMediaStorage();

  try {
    return await client.send(
      new Command({
        Bucket: bucket,
        ...params
      }),
      {
        abortSignal: AbortSignal.timeout(15000)
      }
    );
  } catch (cause) {
    if (cause.name === "NoSuchKey") return null;

    throw Object.assign(
      new Error("Media storage unavailable", { cause }),
      { statusCode: 503 }
    );
  }
}

export const getObject = (Key) =>
  send(GetObjectCommand, { Key });

export const putObject = (Key, Body, ContentType) =>
  send(PutObjectCommand, {
    Key,
    Body,
    ContentType
  });

export const deleteObject = (Key) =>
  send(DeleteObjectCommand, { Key });
