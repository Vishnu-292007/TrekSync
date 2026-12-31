
import { closeInvitationClient } from "./consumers/invitation.js";
import dotenv from "dotenv";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { startNotificationConsumer } from "./consumers/notification.consumer.js";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true
});

const SHUTDOWN_TIMEOUT = 30000;

let server;
let consumer;
let shuttingDown = false;

app.locals.isConsumerReady = () =>
  !shuttingDown && consumer?.isReady() === true;

const cleanup = async () => {
  const tasks = [
    async () => {
      if (server?.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) reject(error);
            else resolve();
          });
        });
      }
    },

    async () => {
      if (consumer) {
        await consumer.close();
      }
    },

    async () => {
      closeInvitationClient();
      await disconnectDB();
    }
  ];

  for (const task of tasks) {
    try {
      await task();
    } catch {
      console.error("Notification Service cleanup failed");
      process.exitCode = 1;
    }
  }
};

const shutdown = async () => {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log("Shutting down Notification Service...");

  const shutdownTimer = setTimeout(() => {
    console.error(
      "Notification Service shutdown timed out. Forcing exit."
    );

    process.exit(1);
  }, SHUTDOWN_TIMEOUT);

  try {
    await cleanup();

    if (process.exitCode === 1) {
      console.error(
        "Notification Service shutdown completed with errors"
      );
    } else {
      console.log(
        "Notification Service shutdown completed"
      );
    }
  } finally {
    clearTimeout(shutdownTimer);
  }
};

try {
  const port = Number(process.env.PORT || 5006);

  await connectDB();

  consumer = await startNotificationConsumer();

  server = app.listen(port);

  await once(server, "listening");

  console.log(
    `Notification Service is running on port ${server.address().port}`
  );

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch {
  console.error("Notification Service startup failed");

  process.exitCode = 1;

  await shutdown();
}
