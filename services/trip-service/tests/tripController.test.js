
import test from "node:test";
import assert from "node:assert/strict";

import { createTripControllerSet } from "../src/controllers/trip.controller.js";

const groupA = "507f1f77bcf86cd799439011";
const groupB = "507f1f77bcf86cd799439013";
const userId = "507f1f77bcf86cd799439012";
const tripId = "507f1f77bcf86cd799439014";

const createHarness = ({
    role = "member",
    isMember = true,
    tripGroupId = groupA
} = {}) => {
    const calls = [];

    const existingTrip = {
        _id: tripId,
        groupId: tripGroupId,
        title: "Ooty Trip"
    };

    const dependencies = {
        createTrip: async (data) => {
            calls.push({ method: "createTrip", data });
            return data;
        },

        getTripsByGroup: async (id) => {
            calls.push({ method: "getTripsByGroup", id });
            return [existingTrip];
        },

        getTripById: async (id) => {
            calls.push({ method: "getTripById", id });
            return existingTrip;
        },

        updateTrip: async (id, data) => {
            calls.push({ method: "updateTrip", id, data });
            return { ...existingTrip, ...data };
        },

        deleteTrip: async (id) => {
            calls.push({ method: "deleteTrip", id });
            return existingTrip;
        },

        authorizeGroupAccess: async (
            id,
            requestedUserId,
            allowedRoles = ["owner", "admin", "member"]
        ) => {
            calls.push({
                method: "authorizeGroupAccess",
                groupId: id,
                userId: requestedUserId,
                allowedRoles
            });

            if (!isMember) {
                const error = new Error(
                    "User is not a member of this group"
                );
                error.statusCode = 403;
                throw error;
            }

            if (!allowedRoles.includes(role)) {
                const error = new Error("Insufficient permissions");
                error.statusCode = 403;
                throw error;
            }

            return {
                group_exists: true,
                is_member: true,
                role
            };
        },

        handleAuthorizationError: (error) => error
    };

    const controllers = createTripControllerSet(dependencies);

    const response = {
        statusCode: null,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        }
    };

    let nextError = null;

    const next = (error) => {
        nextError = error;
    };

    return {
        controllers,
        calls,
        response,
        next,
        getNextError: () => nextError
    };
};

test("view trip checks membership using stored group ID", async () => {
    const harness = createHarness({
        role: "member",
        tripGroupId: groupA
    });

    await harness.controllers.getTripByIdController(
        {
            params: { tripId },
            userId
        },
        harness.response,
        harness.next
    );

    const authorizationCall = harness.calls.find(
        (call) => call.method === "authorizeGroupAccess"
    );

    assert.equal(authorizationCall.groupId, groupA);
    assert.equal(authorizationCall.userId, userId);
    assert.equal(harness.response.statusCode, 200);
});

test("user from another group cannot view the trip", async () => {
    const harness = createHarness({
        isMember: false,
        tripGroupId: groupA
    });

    await harness.controllers.getTripByIdController(
        {
            params: { tripId },
            userId
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.getNextError().statusCode, 403);
    assert.equal(harness.response.statusCode, null);
});

test("member cannot update a trip", async () => {
    const harness = createHarness({ role: "member" });

    await harness.controllers.updateTripController(
        {
            params: { tripId },
            userId,
            body: { title: "Updated Trip" }
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.getNextError().statusCode, 403);

    assert.equal(
        harness.calls.some((call) => call.method === "updateTrip"),
        false
    );
});

test("admin can update a trip", async () => {
    const harness = createHarness({ role: "admin" });

    await harness.controllers.updateTripController(
        {
            params: { tripId },
            userId,
            body: { title: "Updated Trip" }
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.response.statusCode, 200);

    assert.equal(
        harness.calls.some((call) => call.method === "updateTrip"),
        true
    );
});

test("admin cannot delete a trip", async () => {
    const harness = createHarness({ role: "admin" });

    await harness.controllers.deleteTripController(
        {
            params: { tripId },
            userId
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.getNextError().statusCode, 403);

    assert.equal(
        harness.calls.some((call) => call.method === "deleteTrip"),
        false
    );
});

test("owner can delete a trip", async () => {
    const harness = createHarness({ role: "owner" });

    await harness.controllers.deleteTripController(
        {
            params: { tripId },
            userId
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.response.statusCode, 200);

    assert.equal(
        harness.calls.some((call) => call.method === "deleteTrip"),
        true
    );
});

test("trip creation ignores frontend group ID and creator ID", async () => {
    const harness = createHarness({ role: "member" });

    await harness.controllers.createTripController(
        {
            params: { groupId: groupA },
            userId,
            body: {
                title: "Ooty Trip",
                groupId: groupB,
                createdBy: groupB
            }
        },
        harness.response,
        harness.next
    );

    const createCall = harness.calls.find(
        (call) => call.method === "createTrip"
    );

    assert.ok(createCall);
    assert.equal(createCall.data.groupId, groupA);
    assert.equal(createCall.data.createdBy, userId);
    assert.equal(harness.response.statusCode, 201);
});

test("trip listing checks membership before retrieving trips", async () => {
    const harness = createHarness({ role: "member" });

    await harness.controllers.getTripsByGroupController(
        {
            params: { groupId: groupA },
            userId
        },
        harness.response,
        harness.next
    );

    const authorizationIndex = harness.calls.findIndex(
        (call) => call.method === "authorizeGroupAccess"
    );

    const retrievalIndex = harness.calls.findIndex(
        (call) => call.method === "getTripsByGroup"
    );

    assert.ok(authorizationIndex >= 0);
    assert.ok(retrievalIndex > authorizationIndex);
    assert.equal(harness.response.statusCode, 200);
});
