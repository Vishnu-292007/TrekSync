import dotenv from "dotenv";
import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { closeGroupClient } from "./grpc/groupClient.js";
import { closeMediaStorage } from "./config/mediaStorage.js";
import { initializeSocket } from "./socket/index.js";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true
});

async function closeConnections() {
  try {
    closeGroupClient();
    closeMediaStorage();
  } finally {
    await disconnectDB();
  }
}

try {
  const port = Number(process.env.PORT || 7000);
  await connectDB();
  const server = createServer(app);
  const io = initializeSocket(server);
  app.set("io", io);
  server.listen(port);
  await once(server, "listening");
  console.log(`Social Service is running on port ${server.address().port}`);

  // Let in-flight requests finish their membership checks and database writes.
  const shutdown = () => {
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);
    io.close(async () => {
      try {
        await closeConnections();
      } catch (error) {
        console.error("Shutdown failed:", error.message);
        process.exitCode = 1;
      }
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
  await closeConnections();
}
