import "dotenv/config";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { closeRabbitMQ } from "../../../shared/messaging/index.js";
import { createApp } from "./app.js";
import { createAuthenticator } from "./middleware/auth.js";
import { createMembershipClient } from "./grpc/membership.js";
import { createLocationService } from "./services/location.service.js";
import { locationSockets } from "./socket/location.socket.js";
import { relay } from "./workers/outbox.js";
import { integer } from "./validators/location.js";
import * as models from "./models/location.models.js";

const tasks = [];
function periodic(interval, task) {
  let active;
  const timer = setInterval(() => {
    if (active) return;
    active = task().catch(error => console.warn("Background operation deferred", error.name))
      .finally(() => { active = undefined; });
  }, interval);
  tasks.push(() => { clearInterval(timer); return active; });
}

async function start() {
  const env = process.env;
  const port = integer(Number(env.PORT ?? 5005), 1, 65535, "Port");
  const maxDuration = integer(Number(env.MAX_SHARE_SECONDS ?? 86400), 1, 86400, "Duration limit");
  const origin = env.CLIENT_URL || "http://localhost:5173";
  const publish = env.LOCATION_PUBLISH_EVENTS === "true";
  if (publish && !env.RABBITMQ_URL) throw new Error("Missing broker configuration");
  const authenticate = createAuthenticator();
  const access = createMembershipClient();
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") throw new Error("Replica set required");
  await Promise.all(Object.values(models).map(model => model.init()));
  const service = createLocationService({ access, maxDuration });
  const notify = scope => sockets.refresh(scope).catch(() => console.warn("Map refresh failed"));
  const server = createServer(createApp({
    authenticate, service, notify, ready: () => mongoose.connection.readyState === 1
  }));
  const sockets = locationSockets(server, { authenticate, access, origin });
  periodic(1000, () => service.sweep(notify, false));
  periodic(15000, () => service.sweep(notify));
  periodic(15000, () => sockets.refresh());
  periodic(300000, () => service.cleanupTrips());
  if (publish) periodic(1000, () => relay());
  server.listen(port, () => console.log("Location Service listening on", port));
  async function stop() {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    const pending = tasks.map(cancel => cancel());
    await new Promise(resolve => sockets.io.close(resolve));
    await Promise.allSettled(pending);
    access.close();
    await closeRabbitMQ();
    await mongoose.disconnect();
  }
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}

start().catch(error => {
  console.error("Location startup failed. Check MongoDB replica set, credentials and service settings.", error.name);
  process.exit(1);
});
