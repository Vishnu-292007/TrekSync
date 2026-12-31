import "dotenv/config";
import mongoose from "mongoose";
import { closeRabbitMQ } from "../../../shared/messaging/index.js";
import app from "./app.js";
import connectDB from "./config/db.js";
import { startGroupGrpcServer } from "./grpc/server.js";
import { closeUserClient } from "./grpc/userClient.js";
import InviteLink from "./models/inviteLink.js";
import Invitation from "./models/invitationmodel.js";
import JoinRequest from "./models/joinrequestmodel.js";
import Outbox from "./models/outbox.model.js";
import { startOutboxWorker } from "./workers/outbox.worker.js";

const port = Number(process.env.PORT || 3002);
const enabled = process.env.GROUP_OUTBOX_ENABLED ?? "false";

let httpServer;
let grpcServer;
let stopWorker;
let closing = false;

async function shutdown() {
    if (closing) return;
    closing = true;
    const timeout = setTimeout(() => {
        console.error("Group Service shutdown timed out");
        grpcServer?.forceShutdown();
        process.exit(1);
    }, 35_000);
    timeout.unref();

    await Promise.all([
        stopWorker?.(),
        httpServer && new Promise(resolve => httpServer.close(resolve)),
        grpcServer && new Promise(resolve => grpcServer.tryShutdown(resolve))
    ]);
    closeUserClient();
    await Promise.allSettled([closeRabbitMQ(), mongoose.disconnect()]);
}

try {
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error();
    if (!["true", "false"].includes(enabled) ||
        (enabled === "true" && !process.env.RABBITMQ_URL?.trim())) {
        console.error("Check GROUP_OUTBOX_ENABLED and RABBITMQ_URL");
        throw new Error();
    }

    await connectDB();
    await Promise.all([InviteLink.init(), Invitation.init(), JoinRequest.init(), Outbox.init()]);
    console.info("MongoDB connection ready");
    grpcServer = await startGroupGrpcServer();
    await new Promise((resolve, reject) => {
        httpServer = app.listen(port);
        httpServer.once("listening", resolve);
        httpServer.once("error", reject);
    });
    if (enabled === "true") stopWorker = startOutboxWorker();
    else console.info("Group event relay disabled. Invitations will remain in the outbox.");
    console.info(`Group Service HTTP server running on port ${port}`);
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
} catch {
    console.error("Group Service startup failed. Check ports, database and mTLS configuration.");
    process.exitCode = 1;
    await shutdown();
}
