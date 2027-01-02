import test from "node:test";
import assert from "node:assert/strict";
import grpc from "@grpc/grpc-js";
import { resolveUserByEmail, verifyUserExists } from "../src/services/userverificationservice.js";
import { checkUserExists, getUserByEmail } from "../src/grpc/userClient.js";

const userId = "507f1f77bcf86cd799439011";
const email = "test@example.invalid";
test("lookup validates IDs and distinguishes a missing user from malformed RPC responses", async () => {
    assert.equal(await resolveUserByEmail(email, async () => ({ found: true, user_id: userId })), userId);
    assert.equal(await verifyUserExists(userId, async () => true), true);
    await assert.rejects(resolveUserByEmail(email, async () => ({ found: false })), { statusCode: 404 });
    await assert.rejects(verifyUserExists(userId, async () => false), { statusCode: 404 });
    for (const value of [null, {}, { found: true, user_id: "invalid" }]) {
        await assert.rejects(resolveUserByEmail(email, async () => value), { statusCode: 500 });
        await assert.rejects(verifyUserExists(userId, async () => value), { statusCode: 500 });
    }
});

test("gRPC request validation fails before network access", async () => {
    await assert.rejects(checkUserExists("bad"), { code: grpc.status.INVALID_ARGUMENT });
    await assert.rejects(getUserByEmail({}), { code: grpc.status.INVALID_ARGUMENT });
});

test("RPC errors map to safe HTTP errors including deadlines and unavailability", async () => {
    for (const [code, emailStatus, idStatus] of [
        [grpc.status.UNAVAILABLE, 503, 503], [grpc.status.DEADLINE_EXCEEDED, 503, 504],
        [grpc.status.INVALID_ARGUMENT, 400, 400]
    ]) {
        const fail = async () => { throw Object.assign(Error("private"), { code }); };
        await assert.rejects(resolveUserByEmail(email, fail), { statusCode: emailStatus });
        await assert.rejects(verifyUserExists(userId, fail), { statusCode: idStatus });
    }
});
