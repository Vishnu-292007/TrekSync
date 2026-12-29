import test from "node:test";
import assert from "node:assert/strict";

import {
    createExpenseControllerSet
} from "../src/controllers/expense.controller.js";

const groupA = "507f1f77bcf86cd799439011";
const userId = "507f1f77bcf86cd799439012";
const tripId = "507f1f77bcf86cd799439014";
const expenseId = "507f1f77bcf86cd799439015";

const existingTrip = {
    _id: tripId,
    groupId: groupA
};

const existingExpense = {
    _id: expenseId,
    tripId,
    groupId: groupA,
    description: "Food",
    amount: 1200,
    paidBy: userId,
    participants: [userId],
    createdBy: userId
};

const createHarness = ({
    role = "member",
    isMember = true
} = {}) => {
    const calls = [];

    const dependencies = {
        createExpense: async (id, data) => {
            calls.push({ method: "createExpense", id, data });
            return { ...existingExpense, ...data };
        },

        getExpensesByTrip: async (id) => {
            calls.push({ method: "getExpensesByTrip", id });
            return [existingExpense];
        },

        getExpenseById: async (id) => {
            calls.push({ method: "getExpenseById", id });
            return existingExpense;
        },

        updateExpense: async (id, data) => {
            calls.push({ method: "updateExpense", id, data });
            return { ...existingExpense, ...data };
        },

        deleteExpense: async (id) => {
            calls.push({ method: "deleteExpense", id });
            return existingExpense;
        },

        getTripById: async (id) => {
            calls.push({ method: "getTripById", id });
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

            if (!isMember || !allowedRoles.includes(role)) {
                const error = new Error("Access denied");
                error.statusCode = 403;
                throw error;
            }

            return {
                group_exists: true,
                is_member: true,
                role
            };
        },

        handleAuthorizationError: error => error
    };

    const controllers = createExpenseControllerSet(dependencies);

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

    return {
        controllers,
        calls,
        response,
        next: error => {
            nextError = error;
        },
        getNextError: () => nextError
    };
};

test("member can create an expense", async () => {
    const harness = createHarness();

    await harness.controllers.createExpenseController(
        {
            params: { tripId },
            userId,
            body: {
                description: "Food",
                amount: 1200,
                paidBy: userId,
                participants: [userId]
            }
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.response.statusCode, 201);
    assert.equal(
        harness.calls.some(call => call.method === "createExpense"),
        true
    );
});

test("expense creation ignores frontend creator ID", async () => {
    const harness = createHarness();

    await harness.controllers.createExpenseController(
        {
            params: { tripId },
            userId,
            body: {
                description: "Food",
                amount: 1200,
                paidBy: userId,
                participants: [userId],
                createdBy: "507f1f77bcf86cd799439099"
            }
        },
        harness.response,
        harness.next
    );

    const createCall = harness.calls.find(
        call => call.method === "createExpense"
    );

    assert.equal(createCall.data.createdBy, userId);
});

test("non-member cannot create an expense", async () => {
    const harness = createHarness({ isMember: false });

    await harness.controllers.createExpenseController(
        {
            params: { tripId },
            userId,
            body: {}
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.getNextError().statusCode, 403);
    assert.equal(
        harness.calls.some(call => call.method === "createExpense"),
        false
    );
});

test("member can view trip expenses", async () => {
    const harness = createHarness();

    await harness.controllers.getExpensesByTripController(
        {
            params: { tripId },
            userId
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.response.statusCode, 200);
    assert.equal(
        harness.calls.findIndex(
            call => call.method === "authorizeGroupAccess"
        ) <
        harness.calls.findIndex(
            call => call.method === "getExpensesByTrip"
        ),
        true
    );
});

test("member cannot update an expense", async () => {
    const harness = createHarness({ role: "member" });

    await harness.controllers.updateExpenseController(
        {
            params: { expenseId },
            userId,
            body: { amount: 1500 }
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.getNextError().statusCode, 403);
    assert.equal(
        harness.calls.some(call => call.method === "updateExpense"),
        false
    );
});

test("admin can update an expense", async () => {
    const harness = createHarness({ role: "admin" });

    await harness.controllers.updateExpenseController(
        {
            params: { expenseId },
            userId,
            body: { amount: 1500 }
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.response.statusCode, 200);
    assert.equal(
        harness.calls.some(call => call.method === "updateExpense"),
        true
    );
});

test("admin cannot delete an expense", async () => {
    const harness = createHarness({ role: "admin" });

    await harness.controllers.deleteExpenseController(
        {
            params: { expenseId },
            userId
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.getNextError().statusCode, 403);
    assert.equal(
        harness.calls.some(call => call.method === "deleteExpense"),
        false
    );
});

test("owner can delete an expense", async () => {
    const harness = createHarness({ role: "owner" });

    await harness.controllers.deleteExpenseController(
        {
            params: { expenseId },
            userId
        },
        harness.response,
        harness.next
    );

    assert.equal(harness.response.statusCode, 200);
    assert.equal(
        harness.calls.some(call => call.method === "deleteExpense"),
        true
    );
});
