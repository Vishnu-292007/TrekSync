import assert from "node:assert/strict";
import { test } from "node:test";
import { closeMediaStorage, getMediaStorage, signUpload } from "../src/config/mediaStorage.js";

const media = { storageKey: "pending/test", mimeType: "image/png", sizeBytes: 42 };

function configure(t, endpoint, publicEndpoint) {
  t.mock.property(process, "env", {
    FLOCI_ENDPOINT: endpoint, FLOCI_PUBLIC_ENDPOINT: publicEndpoint, FLOCI_BUCKET: "treksync-test"
  });
  t.after(closeMediaStorage);
}

test("the Docker client reads internally and signs uploads for the published host port", async t => {
  configure(t, "http://floci:4566", "http://127.0.0.1:14566");
  const { client } = getMediaStorage();
  assert.equal((await client.config.endpoint()).hostname, "floci");
  const url = new URL(await signUpload(media, 300));
  assert.equal(url.origin, "http://127.0.0.1:14566");
  assert.equal(url.pathname, "/treksync-test/pending/test");
  assert.equal(url.searchParams.get("X-Amz-SignedHeaders"), "content-length;content-type;host");
});

test("native development can use a single local endpoint", async t => {
  configure(t, "http://localhost:4566");
  assert.equal(new URL(await signUpload(media, 300)).origin, "http://localhost:4566");
  closeMediaStorage();
  assert.equal(new URL(await signUpload(media, 300)).origin, "http://localhost:4566");
});

test("reject remote endpoints and never give a browser the internal Docker address", t => {
  configure(t, "http://floci:4566");
  for (const [internal, external] of [
    ["http://floci:4566", undefined],
    ["http://floci:4566", "http://floci:4566"],
    ["http://floci:4566", "https://example.com"],
    ["http://floci:4566", "http://localhost:99999"],
    ["http://floci.example.com:4566", "http://localhost:4566"],
    ["https://s3.amazonaws.com", "http://localhost:4566"]
  ]) {
    process.env.FLOCI_ENDPOINT = internal;
    process.env.FLOCI_PUBLIC_ENDPOINT = external;
    assert.throws(getMediaStorage, { statusCode: 503 });
  }
});

test("signed upload URLs use the requested expiration", async t => {
  configure(t, "http://floci:4566", "http://127.0.0.1:4566");

  const url = new URL(await signUpload(media, 300));

  assert.equal(url.searchParams.get("X-Amz-Expires"), "300");
});

test("closing storage repeatedly is safe", t => {
  configure(t, "http://floci:4566", "http://127.0.0.1:4566");

  const first = getMediaStorage();

  assert.notEqual(first.client, first.signer);

  closeMediaStorage();
  assert.doesNotThrow(closeMediaStorage);

  const second = getMediaStorage();

  assert.notEqual(first.client, second.client);
});

test("native development uses one client and default settings", t => {
  configure(t, "http://localhost:4566");

  delete process.env.FLOCI_BUCKET;
  delete process.env.MEDIA_MAX_BYTES;

  const storage = getMediaStorage();

  assert.equal(storage.client, storage.signer);
  assert.equal(storage.bucket, "treksync-media");
  assert.equal(storage.maxBytes, 10485760);
});
