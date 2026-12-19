import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import fs from "fs";
import verifyToken from "./verifyToken.js";

const privateKey = fs.readFileSync(
  new URL("../../services/user-service/keys/private.pem", import.meta.url),
  "utf8",
);

const publicKey = fs.readFileSync(
  new URL("../../services/user-service/keys/public.pem", import.meta.url),
  "utf8",
);

test("should verify a valid RS256 token", () => {
  const token = jwt.sign({ userId: "12345" }, privateKey, {
    algorithm: "RS256",
    expiresIn: "1h",
  });

  const decoded = verifyToken(token, publicKey);

  assert.equal(decoded.userId, "12345");
});

test("should reject an invalid token", () => {
  assert.throws(() => verifyToken("invalid.token.value", publicKey));
});

test("should reject an expired token", () => {
  const token = jwt.sign({ userId: "12345" }, privateKey, {
    algorithm: "RS256",
    expiresIn: "-1s",
  });

  assert.throws(() => verifyToken(token, publicKey));
});
