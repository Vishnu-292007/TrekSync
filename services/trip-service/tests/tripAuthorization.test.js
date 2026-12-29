import test from "node:test";
import assert from "node:assert/strict";
import grpc from "@grpc/grpc-js";

import {
    authorizeGroupAccess,
    handleAuthorizationError
} from "../src/utils/tripAuthorization.js";

const groupId = "507f1f77bcf86cd799439011";
const userId = "507f1f77bcf86cd799439012";

const ownerOnly = ["owner"];
const ownerAndAdmin = ["owner", "admin"];
const allRoles = ["owner", "admin", "member"];

const createValidator = (membership) => async (receivedGroupId, receivedUserId) => {
    assert.equal(receivedGroupId, groupId);
    assert.equal(receivedUserId, userId);
    return membership;
};

for (const role of ["owner", "admin", "member"]) {
    test(`${role} can view trips`, async () => {
        const result = await authorizeGroupAccess(
            groupId,
            userId,
            allRoles,
            createValidator({
                group_exists: true,
                is_member: true,
                role
            })
        );

        assert.equal(result.role, role);
    });

    test(`${role} can create trips`, async () => {
        await assert.doesNotReject(
            authorizeGroupAccess(
                groupId,
                userId,
                allRoles,
                createValidator({
                    group_exists: true,
                    is_member: true,
                    role
                })
            )
        );
    });
}

test("owner can update trips", async () => {
    await assert.doesNotReject(
        authorizeGroupAccess(
            groupId,
            userId,
            ownerAndAdmin,
            createValidator({
                group_exists: true,
                is_member: true,
                role: "owner"
            })
        )
    );
});

test("admin can update trips", async () => {
    await assert.doesNotReject(
        authorizeGroupAccess(
            groupId,
            userId,
            ownerAndAdmin,
            createValidator({
                group_exists: true,
                is_member: true,
                role: "admin"
            })
        )
    );
});

test("member cannot update trips", async () => {
    await assert.rejects(
        authorizeGroupAccess(
            groupId,
            userId,
            ownerAndAdmin,
            createValidator({
                group_exists: true,
                is_member: true,
                role: "member"
            })
        ),
        { statusCode: 403 }
    );
});

test("only owner can delete trips", async () => {
    await assert.doesNotReject(
        authorizeGroupAccess(
            groupId,
            userId,
            ownerOnly,
            createValidator({
                group_exists: true,
                is_member: true,
                role: "owner"
            })
        )
    );
});

for (const role of ["admin", "member"]) {
    test(`${role} cannot delete trips`, async () => {
        await assert.rejects(
            authorizeGroupAccess(
                groupId,
                userId,
                ownerOnly,
                createValidator({
                    group_exists: true,
                    is_member: true,
                    role
                })
            ),
            { statusCode: 403 }
        );
    });
}

test("non-member cannot access group trips", async () => {
    await assert.rejects(
        authorizeGroupAccess(
            groupId,
            userId,
            allRoles,
            createValidator({
                group_exists: true,
                is_member: false,
                role: ""
            })
        ),
        { statusCode: 403 }
    );
});

test("nonexistent group returns 404", async () => {
    await assert.rejects(
        authorizeGroupAccess(
            groupId,
            userId,
            allRoles,
            createValidator({
                group_exists: false,
                is_member: false,
                role: ""
            })
        ),
        { statusCode: 404 }
    );
});

test("membership validation receives the stored group ID", async () => {
    let receivedGroupId;

    const validator = async (requestedGroupId) => {
        receivedGroupId = requestedGroupId;

        return {
            group_exists: true,
            is_member: true,
            role: "member"
        };
    };

    await authorizeGroupAccess(
        groupId,
        userId,
        allRoles,
        validator
    );

    assert.equal(receivedGroupId, groupId);
});

test("Group Service connection failure returns 503", async () => {
    const validator = async () => {
        throw new Error("Connection refused");
    };

    await assert.rejects(
        authorizeGroupAccess(groupId, userId, allRoles, validator),
        {
            statusCode: 503,
            message: "Group Service is unavailable"
        }
    );
});

test("gRPC deadline failure returns 504", async () => {
    const error = new Error("Deadline exceeded");
    error.code = grpc.status.DEADLINE_EXCEEDED;

    await assert.rejects(
        authorizeGroupAccess(
            groupId,
            userId,
            allRoles,
            async () => {
                throw error;
            }
        ),
        { statusCode: 504 }
    );
});

test("gRPC invalid argument returns 400", async () => {
    const error = new Error("Invalid argument");
    error.code = grpc.status.INVALID_ARGUMENT;

    await assert.rejects(
        authorizeGroupAccess(
            groupId,
            userId,
            allRoles,
            async () => {
                throw error;
            }
        ),
        { statusCode: 400 }
    );
});

test("other gRPC failures return 503", () => {
    const error = new Error("Internal failure");
    error.code = grpc.status.INTERNAL;

    const result = handleAuthorizationError(error);

    assert.equal(result.statusCode, 503);
    assert.equal(result.message, "Group Service is unavailable");
});
