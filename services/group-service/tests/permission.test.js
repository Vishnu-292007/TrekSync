import test from "node:test";
import assert from "node:assert/strict";
import { requireGroupAdmin, requireGroupMember, requireGroupOwner } from "../src/middleware/permission.js";

function captureNext(middleware, request) {
    let nextValue;
    let nextCalled = false;
    middleware(request, {}, (value) => {
        nextCalled = true;
        nextValue = value;
    });
    return { nextCalled, nextValue };
}

test("group invitation admin guard allows owner and admin roles only", () => {
    for (const role of ["owner", "admin"]) {
        const result = captureNext(requireGroupAdmin, { group: {}, groupMember: { role } });
        assert.equal(result.nextCalled, true);
        assert.equal(result.nextValue, undefined);
    }

    const result = captureNext(requireGroupAdmin, { group: {}, groupMember: { role: "member" } });
    assert.equal(result.nextCalled, true);
    assert.equal(result.nextValue.statusCode, 403);
});

test("group owner guard rejects admins and members", () => {
    for (const role of ["admin", "member"]) {
        const result = captureNext(requireGroupOwner, { group: {}, groupMember: { role } });
        assert.equal(result.nextCalled, true);
        assert.equal(result.nextValue.statusCode, 403);
    }
});

test("group member guard rejects malformed identity before database access", async () => {
    const invalidUser = await requireGroupMember({ params: { groupId: "507f1f77bcf86cd799439011" }, userId: "invalid" }, {}, (error) => error);
    assert.equal(invalidUser.statusCode, 401);

    const invalidGroup = await requireGroupMember({ params: { groupId: "invalid" }, userId: "507f1f77bcf86cd799439011" }, {}, (error) => error);
    assert.equal(invalidGroup.statusCode, 400);
});
