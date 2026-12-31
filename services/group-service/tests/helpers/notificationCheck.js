import assert from "node:assert/strict";
import grpc from "@grpc/grpc-js";
import { once } from "node:events";
import { startGroupGrpcServer } from "../../src/grpc/server.js";
import Outbox from "../../src/models/outbox.model.js";
import Notification from "../../../notification-service/src/models/notification.model.js";
import { handleNotificationEvent } from "../../../notification-service/src/consumers/notification.processor.js";
import { closeInvitationClient } from "../../../notification-service/src/consumers/invitation.js";

export async function notificationCheck(t, services, path, owner, recipient) {
    for (const key of ["CA_PATH", "SERVER_CERT_PATH", "SERVER_KEY_PATH"]) {
        process.env["GROUP_GRPC_" + key] = process.env["GRPC_" + key];
    }
    const bind = grpc.Server.prototype.bindAsync;
    const hook = t.mock.method(grpc.Server.prototype, "bindAsync", function (_, creds, callback) {
        return bind.call(this, "127.0.0.1:0", creds, (err, port) => {
            process.env.GROUP_GRPC_ADDRESS = "localhost:" + port;
            callback(err, port);
        });
    });
    const rpc = await startGroupGrpcServer();
    hook.mock.restore();
    t.after(() => { closeInvitationClient(); rpc.forceShutdown(); });
    const { default: app } = await import("../../../notification-service/src/app.js");
    const http = app.listen(0, "127.0.0.1");
    await once(http, "listening");
    t.after(() => new Promise(resolve => http.close(resolve)));
    await Notification.init();
    t.after(() => Notification.deleteMany({ recipientId: recipient._id }));
    async function read(actor, url = "", expected = 200, method = "GET") {
        const response = await fetch("http://127.0.0.1:" + http.address().port + "/api/v1/notifications" + url,
            { method, headers: { Authorization: "Bearer " + services.sign(actor._id) } });
        assert.equal(response.status, expected);
        return (await response.json()).data;
    }
    const invite = await services.request(owner, "POST", path + "/invitations", 201, { email: recipient.email });
    const row = await Outbox.findOne({ "data.invitationId": invite._id });
    const event = JSON.parse(JSON.stringify(row));
    await assert.rejects(handleNotificationEvent({ ...event, data: { ...event.data, recipientId: owner._id } }),
        { retryable: false });
    await Promise.all([handleNotificationEvent(event), handleNotificationEvent(event)]);
    assert.equal((await read(owner)).notifications.length, 0);
    assert.equal((await read(recipient, "/unread-count")).unreadCount, 1);
    const [item] = (await read(recipient)).notifications;
    assert.equal(item.data.invitationId, invite._id);
    await read(owner, "/" + item._id + "/read", 404, "PATCH");
    await read(recipient, "/" + item._id + "/read", 200, "PATCH");
    await handleNotificationEvent(event);
    assert.equal((await read(recipient, "/unread-count")).unreadCount, 0);
    await services.request(recipient, "PATCH", "/invitations/" + invite._id + "/respond", 200, { status: "accepted" });
    assert.equal((await read(recipient)).notifications[0].data.status, "accepted");
    await handleNotificationEvent(event);
    assert.equal((await read(recipient)).notifications.length, 1);
}
