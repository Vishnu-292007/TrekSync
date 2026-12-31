import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import { closeRabbitMQ } from "../../../shared/messaging/index.js";
import Outbox, { enqueueInvitation } from "../src/models/outbox.model.js";
import { processOutbox, startOutboxWorker } from "../src/workers/outbox.worker.js";

const invitation = {
    _id: new mongoose.Types.ObjectId(),
    invitedUser: new mongoose.Types.ObjectId(),
    invitedBy: new mongoose.Types.ObjectId(),
    groupId: new mongoose.Types.ObjectId(),
    createdAt: new Date(),
    status: "pending"
};

test("outbox requires a transaction and serializes only the persisted invitee and safe fields", async t => {
    const group = { name: "Weekend\nCrew", members: ["private"] };
    await assert.rejects(enqueueInvitation(invitation, group), /transaction required/);
    const session = { inTransaction: () => true };
    let event;
    t.mock.method(Outbox.prototype, "save", async function (options) {
        assert.equal(options.session, session);
        await this.validate();
        event = this.toObject();
    });
    await enqueueInvitation(invitation, group, session);
    assert.match(event.eventId, /^[0-9a-f-]{36}$/);
    assert.equal(event.status, "pending");
    assert.equal(event.source, "group-service");
    assert.equal(event.version, 1);
    assert.equal(event.eventType, "group.invitation.created");
    assert.deepEqual(event.occurredAt, invitation.createdAt);
    assert.deepEqual(event.data, {
        actorId: invitation.invitedBy, recipientId: invitation.invitedUser,
        invitationId: invitation._id, groupId: invitation.groupId,
        groupName: "Weekend Crew", status: "pending"
    });
});

function fakeModel(attempts) {
    const event = {
        _id: "row", eventId: "same-event", eventType: "group.invitation.created",
        source: "group-service", version: 1, occurredAt: invitation.createdAt,
        data: { recipientId: invitation.invitedUser }, attempts
    };
    return {
        writes: [],
        async updateMany() {},
        async findOneAndUpdate(filter, update) {
            assert.equal(filter.attempts.$lt, 10);
            assert.equal(update.$inc.attempts, 1);
            this.lock = update.$set.lockToken;
            return event;
        },
        async updateOne(filter, update) {
            assert.deepEqual(filter, { _id: event._id, status: "processing", lockToken: this.lock });
            this.writes.push(update.$set);
            return { matchedCount: 1 };
        }
    };
}

test("real shared publisher waits for confirmation and treats mandatory returns as failures", async t => {
    const amqp = createRequire(new URL("../../../shared/messaging/connection.js", import.meta.url))("amqplib");
    const channel = new EventEmitter();
    const connection = new EventEmitter();
    connection.createConfirmChannel = async () => channel;
    connection.close = channel.close = async () => {};
    channel.assertExchange = async () => {};
    const old = process.env.RABBITMQ_URL;
    process.env.RABBITMQ_URL = "amqp://example.invalid";
    t.mock.method(amqp, "connect", async () => connection);
    t.after(async () => {
        await closeRabbitMQ();
        if (old === undefined) delete process.env.RABBITMQ_URL;
        else process.env.RABBITMQ_URL = old;
    });
    const model = fakeModel(1);
    for (const returned of [true, false]) {
        const sent = Promise.withResolvers();
        channel.publish = (...args) => sent.resolve(args);
        const task = processOutbox({ model, isPending: async () => true });
        const [exchange, key, body, properties, confirm] = await sent.promise;
        assert.equal(exchange, "treksync.events");
        assert.equal(key, "group.invitation.created");
        assert.equal(properties.mandatory, true);
        assert.equal(properties.persistent, true);
        assert.equal(properties.messageId, "same-event");
        assert.equal(JSON.parse(body).data.recipientId, String(invitation.invitedUser));
        assert.equal(model.writes.length, 0);
        if (returned) channel.emit("return", { properties });
        confirm(null);
        await task;
        const write = model.writes.pop();
        assert.equal(write.status, returned ? "pending" : "published");
        assert.equal(write.lockToken, null);
        if (!returned) assert.ok(write.publishedAt);
    }
});

test("publish failure backs off, sanitizes details and exhausts at ten claims", async t => {
    const warn = t.mock.method(console, "warn", () => {});
    for (const attempts of [1, 8, 10]) {
        const model = fakeModel(attempts);
        const start = Date.now();
        await processOutbox({ model, isPending: async () => true, publish: async () => { throw Error("sensitive"); } });
        const write = model.writes[0];
        assert.equal(write.status, attempts === 10 ? "failed" : "pending");
        assert.ok(write.nextAttemptAt >= start + Math.min(60000, 1000 * 2 ** attempts));
        assert.ok(write.nextAttemptAt <= Date.now() + 60000);
        assert.doesNotMatch(write.lastError, /sensitive/);
    }
    assert.doesNotMatch(JSON.stringify(warn.mock.calls), /sensitive/);
});

test("a failed invitation lookup retries without publishing or suppressing", async () => {
    const model = fakeModel(1);
    let published = false;
    await processOutbox({
        model, isPending: async () => { throw new Error("database unavailable"); },
        publish: async () => { published = true; }
    });
    assert.equal(published, false);
    assert.equal(model.writes[0].status, "pending");
    assert.ok(model.writes[0].nextAttemptAt > new Date());
});

test("shutdown waits for the in-flight claim and prevents overlapping or later ticks", async () => {
    let calls = 0;
    const publishing = Promise.withResolvers();
    const stop = startOutboxWorker(async () => { calls++; await publishing.promise; }, 1);
    await delay(8);
    let stopped = false;
    const task = stop().then(() => { stopped = true; });
    await delay(5);
    assert.equal(stopped, false);
    publishing.resolve();
    await task;
    await delay(5);
    assert.equal(calls, 1);
});
