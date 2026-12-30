import test from "node:test";
import assert from "node:assert/strict";
import User from "../src/models/user.model.js";
import { getUserByEmail, getUsersByIds } from "../src/grpc/server.js";

function invoke(email) {
    return new Promise((resolve) => {
        getUserByEmail({ request: { email } }, (error, response) => resolve({ error, response }));
    });
}

test("email lookup normalizes input and returns only the user ID", async () => {
    const originalFindOne = User.findOne;
    const userId = "507f1f77bcf86cd799439011";
    let query;
    let selected;
    User.findOne = (value) => {
        query = value;
        return {
            select(fields) {
                selected = fields;
                return { lean: async () => ({ _id: userId, email: "traveller@example.com", password: "must-not-leak" }) };
            }
        };
    };
    try {
        const result = await invoke(" Traveller@Example.com ");
        assert.equal(result.error, null);
        assert.deepEqual(query, { email: "traveller@example.com" });
        assert.equal(selected, "_id");
        assert.deepEqual(result.response, { found: true, user_id: userId });
        assert.equal("password" in result.response, false);
    } finally {
        User.findOne = originalFindOne;
    }
});

test("email lookup reports absent users without returning user data", async () => {
    const originalFindOne = User.findOne;
    User.findOne = () => ({ select: () => ({ lean: async () => null }) });
    try {
        assert.deepEqual(await invoke("nobody@example.com"), {
            error: null,
            response: { found: false, user_id: "" }
        });
    } finally {
        User.findOne = originalFindOne;
    }
});

test("email lookup rejects malformed input before querying the database", async () => {
    const originalFindOne = User.findOne;
    User.findOne = () => { throw new Error("Database should not be queried"); };
    try {
        const result = await invoke("not an email");
        assert.equal(result.error.code, 3);
        assert.equal(result.response, undefined);
    } finally {
        User.findOne = originalFindOne;
    }
});

test("batch identity lookup returns only user IDs, display names and profile images", async () => {
    const originalFind = User.find;
    const userId = "507f1f77bcf86cd799439011";
    let query;
    let selected;
    User.find = (value) => {
        query = value;
        return {
            select(fields) {
                selected = fields;
                return { lean: async () => [{ _id: userId, name: "A Traveller", profileImage: "/photo.jpg", email: "private@example.com", password: "secret" }] };
            }
        };
    };
    try {
        const result = await new Promise((resolve) => getUsersByIds(
            { request: { user_ids: [userId, userId] } },
            (error, response) => resolve({ error, response })
        ));
        assert.equal(result.error, null);
        assert.deepEqual(query, { _id: { $in: [userId] } });
        assert.equal(selected, "_id name profileImage");
        assert.deepEqual(result.response, {
            users: [{ user_id: userId, display_name: "A Traveller", profile_image: "/photo.jpg" }]
        });
    } finally {
        User.find = originalFind;
    }
});

test("batch identity lookup rejects malformed IDs before querying the database", async () => {
    const originalFind = User.find;
    User.find = () => { throw new Error("Database should not be queried"); };
    try {
        const result = await new Promise((resolve) => getUsersByIds(
            { request: { user_ids: ["invalid"] } },
            (error, response) => resolve({ error, response })
        ));
        assert.equal(result.error.code, 3);
        assert.equal(result.response, undefined);
    } finally {
        User.find = originalFind;
    }
});
