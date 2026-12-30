import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import { after, before, beforeEach, mock } from "node:test";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import jwt from "jsonwebtoken";
import { closeGroupClient } from "../../src/grpc/groupClient.js";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const userId = "507f1f77bcf86cd799439011";
const otherUserId = "507f1f77bcf86cd799439012";
const groupId = "507f1f77bcf86cd799439013";
const groupServer = new grpc.Server();
const member = (call, done) => done(null, { group_exists: true, is_member: true });
const membership = mock.fn(member);
let server;
let baseUrl;

function bearer(payload = { userId }, expiresIn = "5m") {
  return "Bearer " + jwt.sign(payload, privateKey, { algorithm: "RS256", expiresIn });
}

before(async () => {
  const proto = fileURLToPath(new URL("../../../../shared/proto/group.proto", import.meta.url));
  const definition = protoLoader.loadSync(proto, { keepCase: true });
  const { GroupService } = grpc.loadPackageDefinition(definition).group;
  groupServer.addService(GroupService.service, { ValidateGroupMembership: membership });
  const port = await new Promise((resolve, reject) => {
    groupServer.bindAsync("127.0.0.1:0", grpc.ServerCredentials.createInsecure(),
      (err, port) => err ? reject(err) : resolve(port));
  });

  // Only the loopback test transport bypasses TLS. No developer credentials are read.
  mock.property(process, "env", {
    ...process.env,
    GROUP_GRPC_ADDRESS: `127.0.0.1:${port}`,
    GROUP_GRPC_TIMEOUT_MS: "3000",
    GRPC_CA_PATH: "test-ca",
    GRPC_CLIENT_CERT_PATH: "test-cert",
    GRPC_CLIENT_KEY_PATH: "test-key"
  });
  mock.method(grpc.credentials, "createSsl", () => grpc.credentials.createInsecure());
  const readFile = fs.readFileSync;
  const keyUrl = new URL("../../../../shared/keys/public.pem", import.meta.url);
  mock.method(fs, "readFileSync", (path, ...args) => {
    if (path.href === keyUrl.href) return publicKey;
    if (["test-ca", "test-cert", "test-key"].includes(path)) return Buffer.alloc(0);
    return readFile(path, ...args);
  });

  const { default: app } = await import("../../src/app.js");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  membership.mock.resetCalls();
  membership.mock.mockImplementation(member);
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  closeGroupClient();
  groupServer.forceShutdown();
  mock.restoreAll();
});

async function request(method, path, { authorization = bearer(), body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (authorization) headers.Authorization = authorization;
  const response = await fetch(baseUrl + path, { method, headers, body: JSON.stringify(body) });
  return { status: response.status, ...await response.json() };
}

function expectError(result, status, code) {
  assert.equal(result.status, status);
  assert.equal(result.success, false);
  assert.equal(result.error.code, code);
}

export { server, baseUrl, bearer, request, expectError, membership, groupId, userId, otherUserId, privateKey };
