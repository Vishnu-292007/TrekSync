
import "dotenv/config";
import mongoose from "mongoose";

import app from "./app.js";
import connectDB from "./config/database.js";
import startGrpcServer from "./grpc/server.js";
import User from "./models/user.model.js";

import {
  startOutboxWorker,
  stopOutboxWorker
} from "./workers/outbox.worker.js";

import {
  closeRabbitMQ
} from "../../../shared/messaging/index.js";

const PORT = process.env.PORT || 3001;
const SHUTDOWN_TIMEOUT = 30000;

let httpServer;
let grpcServer;
let shuttingDown = false;

async function shutdown() {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log("Shutting down User Service...");

  const shutdownTimer = setTimeout(() => {
    console.error(
      "User Service shutdown timed out. Forcing exit."
    );

    process.exit(1);
  }, SHUTDOWN_TIMEOUT);

  const tasks = [
    async () => {
      if (httpServer?.listening) {
        await new Promise((resolve, reject) => {
          httpServer.close((error) => {
            if (error) reject(error);
            else resolve();
          });
        });
      }
    },

    async () => {
      if (grpcServer) {
        await new Promise((resolve) => {
          grpcServer.tryShutdown(() => resolve());
        });
      }
    },

    stopOutboxWorker,
    closeRabbitMQ,
    () => mongoose.disconnect()
  ];

  try {
    for (const task of tasks) {
      try {
        await task();
      } catch (error) {
        console.error("Shutdown failed:", error.message);
        process.exitCode = 1;
      }
    }

    if (process.exitCode === 1) {
      console.error(
        "User Service shutdown completed with errors"
      );
    } else {
      console.log("User Service shutdown completed");
    }
  } finally {
    clearTimeout(shutdownTimer);
  }
}

async function startServer() {
  try {
    await connectDB();

    await User.init();

    await startOutboxWorker();

    grpcServer = startGrpcServer();

    httpServer = app.listen(PORT, () => {
      console.log(`User Service is running on port ${PORT}...`);
    });

    httpServer.on("error", async (error) => {
      console.error("HTTP server failed:", error.message);
      process.exitCode = 1;
      await shutdown();
    });

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exitCode = 1;

    await shutdown();
  }
}

startServer();
