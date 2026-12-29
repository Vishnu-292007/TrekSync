import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { validateInviteUser } from "../src/middleware/validation.js";

function validate(body) {
    let error;
    let nextCalled = false;
    validateInviteUser({ body }, {}, (value) => {
        error = value;
        nextCalled = true;
    });
    return { error, nextCalled };
}

test("email invitations accept a valid address and reject malformed or ambiguous payloads", () => {
    assert.equal(validate({ email: "traveller@example.com" }).error, undefined);
    assert.equal(validate({ email: " traveller@example.com " }).error, undefined);
    assert.equal(validate({ email: "not-an-email" }).error.statusCode, 400);
    assert.equal(validate({ email: "x".repeat(250) + "@a.co" }).error.statusCode, 400);
    assert.equal(validate({ email: "traveller@example.com", invitedUser: new mongoose.Types.ObjectId().toString() }).error.statusCode, 400);
});

test("legacy ObjectId invitation payload remains accepted", () => {
    const result = validate({ invitedUser: new mongoose.Types.ObjectId().toString() });
    assert.equal(result.error, undefined);
    assert.equal(result.nextCalled, true);
});
