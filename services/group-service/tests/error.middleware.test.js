import test from "node:test";
import assert from "node:assert/strict";
import errorHandler, { redactSensitiveDetails } from "../src/middleware/error.js";

function invokeErrorHandler(error) {
    let response;
    const res = {
        headersSent: false,
        status(statusCode) {
            response = { statusCode };
            return this;
        },
        json(body) {
            response.body = body;
            return response;
        }
    };
    errorHandler(error, {}, res, (nextError) => { throw nextError; });
    return response;
}

test("development 500 logging includes diagnostics, redacts secrets, and keeps the response generic", (t) => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    const logged = [];
    t.mock.method(console, "error", (...args) => logged.push(args));

    try {
        const error = new Error(
            "Mongo failed for mongodb://user:password@localhost/db?token=abc; password=hunter2"
        );
        error.code = "E_DB";
        const response = invokeErrorHandler(error);

        assert.equal(response.statusCode, 500);
        assert.deepEqual(response.body, {
            success: false,
            message: "Internal Server Error"
        });
        assert.equal(logged.length, 1);
        assert.equal(logged[0][0], "Internal Server Error:");
        assert.equal(logged[0][1].name, "Error");
        assert.match(logged[0][1].message, /Mongo failed/);
        assert.equal(logged[0][1].code, "E_DB");
        assert.match(logged[0][1].stack, /error\.middleware\.test\.js/);
        const serialized = JSON.stringify(logged[0]);
        assert.doesNotMatch(serialized, /user:password|hunter2|token=abc/);
        assert.match(serialized, /REDACTED CONNECTION STRING/);
    } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
    }
});

test("internal errors are not logged outside development", (t) => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    let logCount = 0;
    t.mock.method(console, "error", () => { logCount += 1; });

    try {
        const response = invokeErrorHandler(new Error("private details"));
        assert.equal(response.statusCode, 500);
        assert.equal(response.body.message, "Internal Server Error");
        assert.equal(logCount, 0);
    } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
    }
});

test("diagnostic redaction removes bearer tokens, JWTs, and private keys", () => {
    const value = "Bearer abc Basic dXNlcjpwYXNz amqp://user:password@localhost/vhost eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature -----BEGIN PRIVATE KEY-----\\nsecret\\n-----END PRIVATE KEY-----";
    const redacted = redactSensitiveDetails(value);
    assert.doesNotMatch(redacted, /abc|dXNlcjpwYXNz|user:password|eyJ|secret/);
    assert.match(redacted, /REDACTED/);
});

test("diagnostics remove identities, quoted fields and user information in broker URLs", () => {
    const input = 'amqps://user:secret@host.example.org/private joe@example.invalid 507f1f77bcf86cd799439013 {"name":"Full Name","phone":"1234567890","password":"two words"}';
    assert.doesNotMatch(redactSensitiveDetails(input), /joe|507f1|Full Name|1234567890|two words|private|secret/);
});
